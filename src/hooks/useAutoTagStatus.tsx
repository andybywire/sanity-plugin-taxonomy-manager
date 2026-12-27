import {useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react'
import {useSchema} from 'sanity'

import {SchemeRunContext} from '../components/SchemeRunProvider'
import {CONCEPTS_PERSPECTIVE, releaseOf, type ConceptDrafts} from '../core/autoTag/published'
import {mergeRules} from '../core/autoTag/config'
import {schemeFields, type SchemaTypeLike} from '../core/autoTag/fields'
import {awaitsEmbeddingsSetup, type EmbeddingsSettings} from '../core/autoTag/readiness'
import {recordedDrafts, type SchemeRecord} from '../core/autoTag/records'
import type {ReleaseState} from '../core/autoTag/staged'
import type {RunConcept} from '../core/autoTag/run'
import {DEFAULT_SELECTION_RULES} from '../core/autoTag/selection'
import {autoTagStatus, type AutoTagStatus} from '../core/autoTag/status'
import type {TaxonomyPerspective, TypeCoverage} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

type Reads = {
  /** The document types these answered for (`typesKey`): the scheme's, once its document loads. */
  types: string
  /** Read again with the rest (#291): they're changed outside Studio. */
  settings: EmbeddingsSettings | null
  /** Read through the settings' projection, with them. */
  coverage: TypeCoverage
  concepts: RunConcept[]
  counts: ReadonlyMap<string, number>
  schemeRecord: SchemeRecord | null
  /** The document of the release the scheme record names as staged (D36). */
  release: ReleaseState | null
  /** What a run doesn't evaluate as it stands (#289). */
  drafts: ConceptDrafts
  /** Each recorded draft's revision now (#299): which are still as AutoTag left them. */
  draftRevisions: ReadonlyMap<string, string>
}

/**
 * #### Use Auto Tag Status
 * What the scheme panel shows before a run (`core/autoTag/status`): the
 * readiness report, every field bound to the scheme with its coverage and
 * document count, the concepts, and the calibration.
 *
 * Read with one-shot queries when the panel opens, again when a run of this
 * scheme finishes or is applied, and on `refresh()` (Andy, 2026-12-08): no
 * listeners. The embeddings settings and the projection's coverage are read
 * with the rest (#291), the settings through the run holder, which holds what
 * changed; and while something they decide stops a run, the status is read
 * again whenever the browser tab regains focus, as after running the CLI. A
 * read in progress leaves the last status in view.
 *
 * @param scheme - the scheme document's published id
 * @param schemeId - the scheme's `schemeId` field, which the fields' filters name
 * @param perspective - which version of each concept and document is read
 * @throws Error outside `SchemeRunProvider`, which the plugin mounts around the
 *   Studio when Auto Tag is on
 */
export function useAutoTagStatus({
  scheme,
  schemeId,
  perspective,
}: {
  scheme: string
  schemeId: string
  perspective: TaxonomyPerspective
}) {
  const holder = useContext(SchemeRunContext)
  if (!holder) {
    throw new Error(
      '[autoTag] useAutoTagStatus needs the SchemeRunProvider the plugin mounts around the Studio',
    )
  }
  const {recheckSettings, autoTag, runs, cleared} = holder
  // Clearing the staged release changes what the panel shows: read again (D36).
  const clears = cleared.get(scheme) ?? 0
  const port = useTaxonomyDataPort()
  const schema = useSchema()

  const fields = useMemo(() => {
    const types = schema
      .getTypeNames()
      .map((name) => schema.get(name))
      .filter((type) => type !== undefined) as unknown as SchemaTypeLike[]
    return schemeFields(types, schemeId)
  }, [schema, schemeId])
  const documentTypes = useMemo(() => [...new Set(fields.map((f) => f.documentType))], [fields])
  const typesKey = documentTypes.join('\u0000')
  const coverageTypes = useMemo(() => [...documentTypes, 'skosConcept'], [documentTypes])
  const readTypeCoverage = port.useReadTypeCoverage()
  const readSchemeConcepts = port.useReadSchemeConcepts()
  const readConceptDrafts = port.useReadConceptDrafts()
  const countDocuments = port.useCountDocuments()
  const readRecords = port.useReadRecords()
  const readRelease = port.useReadRelease()
  const readDraftRevisions = port.useReadDraftRevisions()

  // A run of this scheme that searched, or staging, changes what the panel
  // shows. A free rebuild doesn't: it runs on every selection change, and
  // reading again each time would cost three queries a click (D33). A run
  // already finished when the panel opens is read once, with the rest.
  const held = runs.get(scheme)?.state
  const finished = held?.status === 'done' ? held : null
  const seen = useRef(finished)
  const [refreshes, setRefreshes] = useState(0)
  const refresh = useCallback(() => setRefreshes((n) => n + 1), [])
  useEffect(() => {
    if (!finished || finished === seen.current) return
    const previous = seen.current
    seen.current = finished
    const searched = finished.spent > 0 && finished.outcome !== previous?.outcome
    if (searched) setRefreshes((n) => n + 1)
  }, [finished])
  // Staging, from a finished run or, with a refresh waiting, from stored scores (D94).
  const applied = held && 'applied' in held ? held.applied : null
  const seenApplied = useRef(applied)
  useEffect(() => {
    if (!applied || applied === seenApplied.current) return
    seenApplied.current = applied
    setRefreshes((n) => n + 1)
  }, [applied])
  // A run that stopped but saved what it finished changed the records too (#284, #285): a
  // first run's calibration among them.
  const stopped =
    (held?.status === 'canceled' || held?.status === 'failed') && held.saved > 0 ? held : null
  const seenStop = useRef(stopped)
  useEffect(() => {
    if (!stopped || stopped === seenStop.current) return
    seenStop.current = stopped
    setRefreshes((n) => n + 1)
  }, [stopped])

  const [reads, setReads] = useState<Reads | null>(null)
  const [error, setError] = useState<unknown>(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([
      recheckSettings().then(async (settings) => ({
        settings,
        coverage: await readTypeCoverage({
          types: coverageTypes,
          projection: settings?.projection ?? null,
        }),
      })),
      // Only published concepts are evaluated (#289), whatever the panel's perspective.
      readSchemeConcepts({scheme, perspective: CONCEPTS_PERSPECTIVE}),
      countDocuments({types: documentTypes, perspective}),
      readRecords({schemes: [scheme]}).then(async (records) => {
        const schemeRecord = records.schemes.find((r) => r.scheme === scheme) ?? null
        const staged = schemeRecord?.staged
        // The drafts AutoTag made, as they stand now (#299): which still wait for Publish or Discard.
        const drafted = recordedDrafts(schemeRecord).map((entry) => entry.document)
        const [release, draftRevisions] = await Promise.all([
          staged ? readRelease(staged.release) : null,
          drafted.length > 0 ? readDraftRevisions(drafted) : new Map<string, string>(),
        ])
        return {schemeRecord, release, draftRevisions}
      }),
      readConceptDrafts({scheme, release: releaseOf(perspective)}),
    ]).then(
      ([
        {settings, coverage},
        concepts,
        counts,
        {schemeRecord, release, draftRevisions},
        drafts,
      ]) => {
        if (cancelled) return
        setError(null)
        setReads({
          types: typesKey,
          settings,
          coverage,
          concepts,
          counts,
          schemeRecord,
          release,
          drafts,
          draftRevisions,
        })
      },
      (reason: unknown) => {
        if (!cancelled) setError(reason)
      },
    )
    return () => {
      cancelled = true
    }
    // `typesKey` stands for `documentTypes` and `coverageTypes`, whose identity changes with the
    // schema.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    scheme,
    perspective,
    typesKey,
    refreshes,
    clears,
    readSchemeConcepts,
    countDocuments,
    readRecords,
    readRelease,
    readDraftRevisions,
    readConceptDrafts,
    recheckSettings,
    readTypeCoverage,
  ])

  // The drafts AutoTag made, watched live while any are recorded (#299, D89): an edit in the
  // next pane shows at once. Until the watch answers, the one-shot read stands in, so staging
  // never opens up while drafts wait.
  const recorded = useMemo(
    () => recordedDrafts(reads?.schemeRecord ?? null).map((entry) => entry.document),
    [reads],
  )
  const watched = port.useWatchDraftRevisions(recorded)
  const draftRevisions = watched.data ?? reads?.draftRevisions ?? null

  const loading = reads === null
  const status = useMemo<AutoTagStatus | null>(() => {
    if (!reads) return null
    const projectRules = autoTag.enabled ? autoTag.rules : DEFAULT_SELECTION_RULES
    return autoTagStatus({
      settings: reads.settings,
      coverage: reads.coverage.coverage,
      projectedFields: reads.coverage.projectedFields,
      fields,
      concepts: reads.concepts,
      counts: reads.counts,
      schemeRecord: reads.schemeRecord,
      release: reads.release,
      rules: mergeRules(projectRules, reads.schemeRecord?.rules),
      drafts: reads.drafts,
      draftRevisions: draftRevisions ?? reads.draftRevisions,
    })
  }, [autoTag, fields, reads, draftRevisions])

  // Settings changed outside Studio show when the user comes back to the tab (#291), but only
  // while they're what stops a run: otherwise focus costs nothing. Drafts need no such read:
  // they're watched (#299, D89).
  const awaitingSetup = status !== null && awaitsEmbeddingsSetup(status.readiness)
  // A read that failed is tried again then too, and once the connection is back (D126).
  const waiting = awaitingSetup || error !== null
  useEffect(() => {
    if (!waiting) return undefined
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [waiting, refresh])

  /**
   * The status is the scheme's own (#308): its document has loaded, with the `schemeId` its fields
   * name, and the reads answer for those fields' types. Before then it can say configuration is
   * missing, or miss that it is.
   */
  const settled = schemeId !== '' && reads?.types === typesKey

  /** `read` is the last read itself: another one each time the status is read, whatever it says. */
  return {loading, status, settled, error, refresh, read: reads}
}
