import {useCallback, useEffect, useMemo, useRef, useState} from 'react'

import {
  DEFAULT_BATCH,
  planStaging,
  releaseTitle,
  type BatchOptions,
  type StagingPlan,
} from '../core/autoTag/batch'
import {canStage, isTaggable, type SchemeField} from '../core/autoTag/fields'
import {setupChecklist} from '../core/autoTag/configuration'
import {configurationMissing} from '../core/autoTag/panels'
import {overviewOf} from '../core/autoTag/overview'
import {calibrationAdvised} from '../core/autoTag/match'
import type {RunOutcome} from '../core/autoTag/run'
import type {AutoTagRules} from '../core/autoTag/selection'
import {
  DEFAULT_SELECTION_SETTINGS,
  panelSettings,
  selectWithSettings,
  thresholdsFor,
  type SelectionSettings,
} from '../core/autoTag/settings'
import {
  fieldId,
  selectedFields,
  selectionOf,
  toggleField as toggleFieldOf,
  toggleType as toggleTypeOf,
  typeGroups,
  typeState as typeStateOf,
  type FieldRef,
  type PanelSelection,
  type TypeState,
} from '../core/autoTag/panelSelection'
import type {RunChanges} from '../core/autoTag/run'
import {runSpecs} from '../core/autoTag/status'
import type {DraftsSettled, SettlingDrafts} from '../components/SchemeRunProvider'
import type {TaxonomyPerspective} from '../core/ports'

import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'
import {useAutoTagStatus} from './useAutoTagStatus'
import {useOpenPanels} from './useOpenPanels'
import {useSchemeRun, type SchemeRunState} from './useSchemeRun'

/** How long the panel waits after a change before preparing (D33). */
export const PREPARE_DEBOUNCE_MS = 400

/** How long the batch stays as it is before its drafts are watched (D134). */
const BATCH_WATCH_MS = 250

/** Nothing changed: what a finished run leaves, since it matched what its plan found (D81). */
const NO_CHANGES: RunChanges = Object.freeze({
  concepts: {added: [], edited: []},
  documents: {added: [], edited: []},
})

/**
 * What's new or edited since the last run (D34), as Match's tiles and Tag's rows say it.
 * A finished run holds the plan it ran, whose changes it has just matched: nothing is left
 * changed (D81). Read as still to come, they warned of documents a refresh had just scored,
 * until the panel planned again. A plan waiting, or one stopped partway, says what it found;
 * while the next plan is made, the last one waiting holds its place (D72).
 */
function changesOf(
  state: SchemeRunState,
  pending: {plan: {changes: RunChanges}} | null,
): RunChanges | null {
  if (state.status === 'done' || (state.status === 'staging' && !state.waiting)) return NO_CHANGES
  if ('plan' in state) return state.plan.changes
  return pending?.plan.changes ?? null
}

/** An outcome to tune from, with the rules it selects under. */
type Tunable = {outcome: RunOutcome; rules: AutoTagRules}

/**
 * What the panel tunes from (#288): a finished run's outcome, or what's stored
 * while a refresh waits; `null` while a plan is being made or a run searches.
 */
function tunableOf(state: SchemeRunState): Tunable | null {
  if ('outcome' in state) return {outcome: state.outcome, rules: state.rules}
  if (state.status === 'ready' || state.status === 'refused') return state.stored
  return null
}

/**
 * #### Use AutoTag Panel
 * The scheme panel's state (D30, D33, D38): its status, its run, and the
 * selection of fields to stage, joined.
 *
 * - **A run covers every field AutoTag can tag** (#253, D41), whatever is
 *   selected. It's prepared on open, and again when Recalibrate changes,
 *   debounced. What's already prepared isn't prepared again, so a run that
 *   ends doesn't set off another read.
 * - **Recalibrate starts checked while it's advised** (#303, D95), so the
 *   refresh that answers the advice is ready to run. A run that recalibrates
 *   clears it. A plan made before the box last changed can't be run: another
 *   is on its way (#312).
 * - **The selection decides only what's staged and counted.** It starts, once
 *   the status arrives, with every field that can be tagged, and changing it
 *   reads nothing.
 * - **A run that stopped after searching is planned again** (#285): it may
 *   have saved what it finished (#284), and the next plan picks up the rest.
 * - **Configuration** (#308): the setup checklist from the status, whether this
 *   is the scheme's first run (no calibration held), and which panels are open.
 * - **Tuning** (#288): the settings, opening on those last staged under or
 *   D46's defaults, and what they select: one selection and its overview, at
 *   the thresholds the matches give the level (D92). From a
 *   finished run, or what's stored while a refresh waits; while a plan is
 *   being made or a run searches, the last one, so the counts don't blank.
 *
 * - **Staging** (#298, D85): Filter and sort's choices, opening on D76's
 *   defaults and not kept between visits; the plan they make of the chosen
 *   fields under the settings, which the button counts and the run holder
 *   stages; and whether staging can start. It can while a refresh waits
 *   (D94): stored scores leave out only what's new.
 *
 * @param schemeId - the scheme's `schemeId` field, which the fields' filters name
 * @param schemeTitle - the scheme's title, for a release's (D85)
 * @param debounceMs - how long to wait after a change; tests pass a short one
 */
export function useAutoTagPanel({
  scheme,
  schemeId,
  schemeTitle,
  perspective,
  debounceMs = PREPARE_DEBOUNCE_MS,
}: {
  scheme: string
  schemeId: string
  schemeTitle?: string
  perspective: TaxonomyPerspective
  debounceMs?: number
}) {
  const status = useAutoTagStatus({scheme, schemeId, perspective})
  const run = useSchemeRun({scheme, perspective})
  const fields = status.status?.fields ?? null

  const [selection, setSelection] = useState<PanelSelection | null>(null)
  // Checked while recalibrating is advised, until the user says otherwise (#303, D95).
  const recalibrationAdvised = status.status !== null && calibrationAdvised(status.status) !== null
  const [recalibrateChoice, setRecalibrate] = useState<boolean | null>(null)
  const recalibrate = recalibrateChoice ?? recalibrationAdvised

  // Not before there's a field to choose: Studio draws the view while the scheme document loads,
  // with no schemeId yet and so no fields, and an empty choice made then would stay (D94).
  useEffect(() => {
    if (selection === null && fields?.some(isTaggable)) {
      setSelection(selectionOf(fields.filter(isTaggable)))
    }
  }, [selection, fields])

  // What can be chosen to stage: not a type that publishes on edit where staging goes to drafts (D85).
  const target = run.staging
  const can = useCallback((field: SchemeField) => canStage(field, target), [target])
  const selected = useMemo(
    () => (selection && fields ? selectedFields(selection, fields, can) : []),
    [selection, fields, can],
  )
  // Every field AutoTag can tag, whatever is selected (#253, D41).
  const specs = useMemo(() => (fields ? runSpecs(fields) : []), [fields])
  // A run that stopped after searching may have saved what it finished (#284): plan again.
  const stopped =
    (run.state.status === 'canceled' || run.state.status === 'failed') && run.state.spent > 0
      ? run.state
      : null
  const lastStop = useRef(stopped)
  const [stops, setStops] = useState(0)
  useEffect(() => {
    if (!stopped || stopped === lastStop.current) return
    lastStop.current = stopped
    setStops((n) => n + 1)
  }, [stopped])
  // Staging, publishing or discarding drafts changes the documents a plan read (#299, D88): plan
  // again, so the counts follow the dataset. It costs nothing: tag fields aren't fingerprinted.
  const [settles, setSettles] = useState(0)
  const applied = 'applied' in run.state ? run.state.applied : null
  const seenApplied = useRef(applied)
  useEffect(() => {
    if (!applied || applied === seenApplied.current) return
    seenApplied.current = applied
    // Or skipping what an author changed since the plan (D115): it no longer says what's there.
    const outdated = applied.skipped.some((s) => s.reason === 'changed')
    if (applied.staged.length > 0 || outdated) setSettles((n) => n + 1)
  }, [applied])
  // What was just staged, published or discarded, until the status has been read again and shows it
  // (D132): in between, the buttons came back on for a moment, over drafts already dealt with.
  const {read} = status
  const [settled, setSettled] = useState<{
    read: typeof read
    staged?: {done: number; total: number}
    drafts?: SettlingDrafts
  } | null>(null)
  const rereading = settled?.read === read && status.error === null ? settled : null
  const [lastApplied, setLastApplied] = useState(applied)
  if (applied && applied !== lastApplied) {
    setLastApplied(applied)
    if (applied.staged.length > 0) {
      const done = applied.staged.length + applied.failed.length + applied.skipped.length
      const total = done + (applied.stopped?.untried.length ?? 0)
      setSettled({read, staged: {done, total}})
    }
  }
  const latestRead = useRef(read)
  useEffect(() => {
    latestRead.current = read
  }, [read])
  // A run that recalibrated has answered the choice: the box goes back to following the advice.
  const calibratedRun =
    run.state.status === 'done' && run.state.spent > 0 && run.state.plan.calibrate
      ? run.state.outcome
      : null
  useEffect(() => {
    if (calibratedRun) setRecalibrate(null)
  }, [calibratedRun])
  // A changed projection plans again (#291): the plan read its documents through the old one.
  // So does another perspective, which reads other versions of them (D124).
  const key = JSON.stringify([
    specs.map(fieldId),
    recalibrate,
    stops,
    run.projection,
    settles,
    perspective ?? null,
  ])
  // The last run that failed after searching, in view until the next starts (#287): the run
  // holder keeps it, so it survives leaving the panel (#290).
  const {lastFailure} = run

  const {prepare, canPrepare} = run
  const prepared = useRef<string | null>(null)
  useEffect(() => {
    if (specs.length === 0 || !canPrepare) return undefined
    if (prepared.current === key) return undefined
    const timer = setTimeout(() => {
      prepared.current = key
      void prepare({specs, recalibrate})
    }, debounceMs)
    return () => clearTimeout(timer)
  }, [key, specs, recalibrate, canPrepare, prepare, debounceMs])

  const toggleField = useCallback((field: FieldRef) => {
    setSelection((current) => (current ? toggleFieldOf(current, field) : current))
  }, [])
  const toggleType = useCallback(
    (type: string) => {
      if (!fields) return
      setSelection((current) => (current ? toggleTypeOf(current, fields, type, can) : current))
    },
    [fields, can],
  )
  const typeState = useCallback(
    (type: string): TypeState =>
      selection && fields ? typeStateOf(selection, fields, type, can) : 'none',
    [selection, fields, can],
  )
  const isSelected = useCallback(
    (field: SchemeField) => Boolean(selection?.has(fieldId(field)) && can(field)),
    [selection, can],
  )

  const current = status.status
  const checklist = useMemo(() => (current ? setupChecklist(current) : null), [current])
  const missing = checklist !== null && configurationMissing(checklist.required)
  const panels = useOpenPanels({
    settled: status.settled,
    missing,
    calibrated: current ? current.calibration !== null : null,
  })

  // Tuning (#288): the last outcome to tune from stays while a plan is made or a run searches.
  const live = useMemo(() => tunableOf(run.state), [run.state])
  const [lastTunable, setLastTunable] = useState<Tunable | null>(live)
  useEffect(() => {
    if (live) setLastTunable(live)
  }, [live])
  const tunable = live ?? lastTunable

  // The plan waiting to search, kept while the next is made (#288): its cost card holds its
  // place, dimmed, until the new cost replaces it, rather than leaving and coming back.
  const pendingNow =
    run.state.status === 'ready' || run.state.status === 'refused'
      ? run.state
      : run.state.status === 'staging'
        ? run.state.waiting
        : null
  const preparing = run.state.status === 'preparing'
  const [lastPending, setLastPending] = useState(pendingNow)
  useEffect(() => {
    if (pendingNow) setLastPending(pendingNow)
    else if (!preparing) setLastPending(null)
  }, [pendingNow, preparing])
  const pending = pendingNow ?? (preparing ? lastPending : null)
  // The box has changed since the plan was made, and the next one isn't started yet (#312). Not
  // before a first run, which calibrates whatever the box says.
  const outdated =
    pendingNow !== null &&
    Boolean(current?.calibration) &&
    !pendingNow.plan.calibrationIncluded &&
    pendingNow.plan.calibrate !== recalibrate
  // Recalibrate is checked and no plan has costed it yet: from the check itself, not once the
  // debounce and the reads are over. A run that just recalibrated has answered it.
  const costing =
    recalibrate &&
    specs.length > 0 &&
    pending === null &&
    (run.state.status === 'idle' ||
      preparing ||
      (run.state.status === 'done' && !(run.state.plan.calibrate && run.state.spent > 0)))
  const [chosen, setChosen] = useState<SelectionSettings | null>(null)
  const held = tunable?.outcome.held?.settings ?? null
  const settings = useMemo(
    () => panelSettings(chosen ?? held ?? DEFAULT_SELECTION_SETTINGS),
    [chosen, held],
  )
  const tune = useMemo(() => {
    if (!tunable) return null
    const {outcome, rules} = tunable
    const thresholds = thresholdsFor(outcome, settings.precision)
    const selection = selectWithSettings(outcome, rules, thresholds, settings)
    return {
      outcome,
      rules,
      thresholds,
      selection,
      overview: overviewOf(outcome, selection, thresholds, settings.max),
    }
  }, [tunable, settings])
  const setSettings = useCallback(
    (change: Partial<SelectionSettings>) => {
      setChosen(panelSettings({...settings, ...change}))
    },
    [settings],
  )
  const resetSettings = useCallback(() => {
    setChosen({...DEFAULT_SELECTION_SETTINGS})
  }, [])

  // Staging (#298, D85): Filter and sort's choices, and the plan the button counts from.
  const [batch, setBatchOptions] = useState<BatchOptions>({...DEFAULT_BATCH})
  const setBatch = useCallback(
    (change: Partial<BatchOptions>) => setBatchOptions((current) => ({...current, ...change})),
    [],
  )
  const fieldRefs = useMemo(
    () => selected.map(({documentType, field}) => ({documentType, field})),
    [selected],
  )
  const plan: StagingPlan | null = useMemo(() => {
    if (!tune) return null
    try {
      return planStaging({
        outcome: tune.outcome,
        rules: tune.rules,
        thresholds: tune.thresholds,
        settings,
        fields: fieldRefs,
        batch,
      })
    } catch {
      // Settings the rules refuse stage nothing; the steppers keep them from it.
      return null
    }
  }, [tune, settings, fieldRefs, batch])
  const {state, busy, apply, publish, undo, clear, clearDrafts: endBatch, restoreDrafts} = run
  const {refresh} = status
  /** Read the status, and plan, again: after either couldn't be read (D126). */
  const tryAgain = useCallback(() => {
    refresh()
    setSettles((n) => n + 1)
  }, [refresh])
  // Publish, Discard or Clear the tagged drafts (#299, D88, D92): then read them again, and plan again.
  const settleDrafts = useCallback(
    async (send: () => Promise<DraftsSettled | null>) => {
      const result = await send()
      if (result) {
        const {mode, done, failed, left, outdated = [], gone} = result
        const total = [done, failed, left, outdated, gone].reduce((n, some) => n + some.length, 0)
        setSettled({
          read: latestRead.current,
          ...(mode === 'clear' ? {} : {drafts: {scheme, mode, done: total, total}}),
        })
      }
      refresh()
      setSettles((n) => n + 1)
      return result
    },
    [refresh, scheme],
  )
  const publishDrafts = useCallback(() => settleDrafts(publish), [settleDrafts, publish])
  const discardDrafts = useCallback(() => settleDrafts(undo), [settleDrafts, undo])
  const clearDrafts = useCallback(() => settleDrafts(endBatch), [settleDrafts, endBatch])
  const taggedDrafts = current?.taggedDrafts ?? null
  // A draft gone is looked into once (#299, D92): discarded in Studio, AutoTag's tags are staged
  // again; published, it leaves the record. Asked again only once the drafts gone change, so a
  // failure isn't retried over and over; or when the holder was busy and answered nothing.
  const goneKey = JSON.stringify(taggedDrafts?.gone ?? [])
  const lookedInto = useRef('[]')
  useEffect(() => {
    if (goneKey === lookedInto.current) return
    lookedInto.current = goneKey
    if (goneKey === '[]' || specs.length === 0) return
    void restoreDrafts(specs).then((changed) => {
      if (changed === null) lookedInto.current = '[]'
      else if (changed) refresh()
    })
    // `current` stands for each reading of the status, which a busy holder waits for.
  }, [goneKey, current, specs, restoreDrafts, refresh])
  // The release AutoTag staged into, while it's open (D36, #300): Clear empties it, then the
  // status reads again (the holder counts each clear) and the panel plans again.
  const stagedRelease = current?.staged ?? null
  const clearStaged = useCallback(async () => {
    await clear()
    // Until it's read again: the button came back on over a release already gone (D134).
    setSettled({read: latestRead.current})
    refresh()
    setSettles((n) => n + 1)
  }, [clear, refresh])
  // Drafts waiting, or a release staged: either holds the next batch back (D76, D90).
  const stagingWaits = taggedDrafts !== null || stagedRelease !== null
  // A refresh waiting doesn't hold staging back (D94): it goes from what's stored, where edited
  // documents keep their last scores. New ones have none, so the panel says how many it leaves out.
  const stageable =
    state.status === 'done' ||
    ((state.status === 'ready' || state.status === 'refused') && state.stored !== null)
  // While a plan is made with none waiting before it, the last counts stand (#312): cleared, they
  // took the tiles' lines with them, and the page moved.
  const changesNow = changesOf(state, pending)
  const [lastChanges, setLastChanges] = useState(changesNow)
  useEffect(() => {
    if (changesNow) setLastChanges(changesNow)
  }, [changesNow])
  const changes = changesNow ?? (preparing ? lastChanges : null)
  // What holds its place while a plan is made is never another perspective's (D124).
  const [seenPerspective, setSeenPerspective] = useState(perspective)
  if (perspective !== seenPerspective) {
    setSeenPerspective(perspective)
    setLastTunable(null)
    setLastPending(null)
    setLastChanges(null)
  }
  const chosenTypes = new Set(fieldRefs.map((f) => f.documentType))
  const newDocuments = changes?.documents.added.filter((d) => chosenTypes.has(d.type)).length ?? 0
  const count = plan?.batch.length ?? 0
  // A document goes into a release from its draft (D27), with whatever else is in the draft (D134).
  // Watched, since an edit in the next pane makes one; and only once Tune and the filter are still.
  const intoRelease = target === 'release' && !stagingWaits
  const batchKey = JSON.stringify(
    intoRelease ? (plan?.batch.map((change) => change.document).sort() ?? []) : [],
  )
  const [watchedKey, setWatchedKey] = useState('[]')
  useEffect(() => {
    const timer = setTimeout(() => setWatchedKey(batchKey), BATCH_WATCH_MS)
    return () => clearTimeout(timer)
  }, [batchKey])
  const watchedBatch = useMemo(() => JSON.parse(watchedKey) as string[], [watchedKey])
  const batchDrafts = useTaxonomyDataPort().useWatchDraftRevisions(watchedBatch).data
  const withEdits =
    intoRelease && batchDrafts
      ? (plan?.batch.filter((change) => batchDrafts.has(change.document)).length ?? 0)
      : 0
  const stage = useCallback(() => {
    if (!tune) return
    void apply({
      settings,
      thresholds: tune.thresholds,
      fields: fieldRefs,
      batch,
      release: {title: releaseTitle(schemeTitle, new Date().toISOString())},
    })
  }, [apply, tune, settings, fieldRefs, batch, schemeTitle])

  return {
    status: status.status,
    /** The setup checklist, once the status is read (#285). */
    checklist,
    /** No calibration is held: the scheme's first run is still to come (#285). */
    firstRun: current !== null && current.calibration === null,
    /** No field bound to the scheme can be tagged. */
    nothingToTag: fields !== null && !fields.some(isTaggable),
    /** Which panels are open, and how to open or close one (#308, D97). */
    panels,
    /** The last run that failed after searching, until the next starts (#287). */
    lastFailure,
    /** The matching settings (#288), within the panel's bounds. */
    settings,
    setSettings,
    resetSettings,
    /** What the settings select, or `null` with no outcome to tune from (#288). */
    tune,
    /**
     * The plan waiting to search, ready or refused, or the last one while the
     * next is made (#288), so its cost card holds its place.
     */
    pending,
    /** The cap the waiting plan is over (D22), so it won't start, or `null` within it. */
    overCap: pending?.status === 'refused' ? pending.cap : null,
    /** A new plan is being made, or about to be, while the last one's cost still shows. */
    replanning: outdated || (preparing && pending !== null),
    /** Recalibrate is checked, and its cost is still being worked out (#312). */
    costing,
    loading: status.loading,
    /** Why the status couldn't be read, until it is: the last one read stays (D126). */
    error: status.error,
    tryAgain,
    run,
    groups: useMemo(() => (fields ? typeGroups(fields) : []), [fields]),
    /** What's new or edited since the last run: none once a run has finished (D81). */
    changes,
    /** The fields to stage: every one that can be tagged, to start (D41). */
    selected,
    selectedCount: selected.length,
    isSelected,
    typeState,
    toggleField,
    toggleType,
    /** Recalibrate's box: the user's choice, or whether it's advised (#303, D95). */
    recalibrate,
    setRecalibrate,
    recalibrationAdvised,
    /** Whether a field can be chosen to stage (D85). */
    canStage: can,
    /** Staging (#298, D85). */
    staging: {
      /** Filter and sort's choices. */
      batch,
      setBatch,
      /** The documents eligible, by the fields, settings and filter chosen, in order. */
      eligible: plan?.eligible.length ?? 0,
      /** The documents that change and hold no tags yet in the chosen fields (#308). */
      untagged: plan?.untagged ?? 0,
      /** The documents the batch stages. */
      count,
      /** Where staging goes, or `null` while that's read. */
      target,
      /** Documents of the chosen types staging leaves out: new, with no scores yet (D94). */
      newDocuments,
      /** Documents in the batch with a draft, whose other edits go into the release (D134). */
      withEdits,
      /** Staging's progress, from the press until what it wrote shows (D132). */
      progress: state.status === 'staging' ? state.progress : (rereading?.staged ?? null),
      /** Staging can start now: not while AutoTag's drafts wait (D76). */
      ready:
        stageable &&
        busy === null &&
        !run.settling &&
        rereading === null &&
        target !== null &&
        count > 0 &&
        !stagingWaits,
      stage,
    },
    /**
     * AutoTag's drafts waiting to be published or discarded (#299, D88), or
     * `null`: while they wait, the rows and Filter and sort are off (D76).
     */
    taggedDrafts,
    /** The drafts can't be acted on: they're being published or discarded, or read again after. */
    draftsHeld: run.settling || rereading !== null,
    /** How far publishing or discarding them has got, until they're read again (D129, D132). */
    draftsProgress: run.settlingDrafts ?? rereading?.drafts ?? null,
    publishDrafts,
    discardDrafts,
    /** End the batch, leaving its drafts to be published from Studio's document list (D92). */
    clearDrafts,
    /** The release AutoTag staged into, while it's open (#300, D90), or `null`. */
    stagedRelease,
    clearStaged,
    /** It's being cleared, or read again after. */
    releaseHeld: run.settling || rereading !== null,
    /** Drafts wait, or a release is staged: the rows and Filter and sort are off (D76). */
    stagingWaits,
  }
}
