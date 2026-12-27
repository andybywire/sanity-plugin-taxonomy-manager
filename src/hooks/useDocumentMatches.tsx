import {DocumentId, getPublishedId} from '@sanity/id-utils'
import {useCallback, useContext, useEffect, useMemo, useState} from 'react'
import {useSchema} from 'sanity'

import {
  heldFor,
  useDocumentMatchHolder,
  type DocumentKey,
  type HeldDocument,
} from '../components/DocumentMatchProvider'
import {SchemeRunContext} from '../components/SchemeRunProvider'
import {mergeRules} from '../core/autoTag/config'
import {documentAction, type DocumentAction} from '../core/autoTag/documentAction'
import {documentSetup, schemeUnread} from '../core/autoTag/documentSetup'
import {
  contentTitles,
  documentSource,
  fieldCandidates,
  foundMatches,
} from '../core/autoTag/documentSource'
import {schemeFields, type SchemaTypeLike, type SchemeField} from '../core/autoTag/fields'
import {CONCEPTS_PERSPECTIVE} from '../core/autoTag/published'
import {settledTerms, type FieldMarks} from '../core/autoTag/marks'
import {withoutBlocked, type FieldMatches} from '../core/autoTag/matchChips'
import type {Coverage} from '../core/autoTag/readiness'
import {
  fieldMarks,
  heldFloors,
  heldMatching,
  heldModelShift,
  type ConceptRecord,
  type MarkKind,
  type SchemeRecord,
} from '../core/autoTag/records'
import {needsReview} from '../core/autoTag/review'
import type {RunConcept, RunDocument} from '../core/autoTag/run'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import {DEFAULT_SELECTION_RULES} from '../core/autoTag/selection'
import {runSpecs} from '../core/autoTag/status'
import {
  newestResults,
  refinedAt,
  storedMatches,
  type StoredMatches,
} from '../core/autoTag/storedMatches'
import {selectedConceptIds} from '../core/fieldValue'
import type {TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

/** A document as its form holds it. */
export type FormDocument = Readonly<Record<string, unknown>> & {_id: string; _type: string}

/** How often the countdown is worked out. */
const TICK_MS = 1000

/** A document's type in the schema, and its fields on the scheme. */
function useDocumentType(
  documentType: string,
  schemeId: string,
): {type: SchemaTypeLike | undefined; fields: SchemeField[]} {
  const schema = useSchema()
  return useMemo(() => {
    const type = schema.get(documentType) as unknown as SchemaTypeLike | undefined
    return {type, fields: type ? schemeFields([type], schemeId) : []}
  }, [schema, documentType, schemeId])
}

/** #### Use Document Specs: every AutoTag field a document's type has on the scheme. */
export function useDocumentSpecs(documentType: string, schemeId: string): RunFieldSpec[] {
  const {fields} = useDocumentType(documentType, schemeId)
  return useMemo(() => runSpecs(fields), [fields])
}

/** #### Use Document Key: what a document's matches are held under. */
export function useDocumentKey(
  scheme: string,
  documentId: string,
  perspective: TaxonomyPerspective,
): DocumentKey {
  // By published id, so a published document's first draft is the same document still.
  const publishedScheme = getPublishedId(DocumentId(scheme))
  const document = getPublishedId(DocumentId(documentId))
  return useMemo(
    () => ({scheme: publishedScheme, document, perspective}),
    [publishedScheme, document, perspective],
  )
}

/** One field's matches, from whichever results are newest. */
function fieldMatches(
  {
    found,
    refined,
    stored,
  }: Pick<HeldDocument, 'found' | 'refined'> & {stored: StoredMatches | null},
  spec: RunFieldSpec | undefined,
  concepts: readonly RunConcept[],
  blocked: ReadonlySet<string>,
): FieldMatches | null {
  const newest = newestResults({found, refined, stored})
  if (!spec || !newest) return null
  // Pinned as of the search, so pinning a match doesn't take its chip; blocked as of now, so
  // unblocking one brings it back.
  const settled = new Set([...(found?.pinned.get(spec.field) ?? []), ...blocked])
  if (newest.from === 'found') {
    const matches = foundMatches(found?.chunks ?? [], spec, concepts, settled)
    return {stage: 'found', concepts: matches.map((m) => m.concept)}
  }
  const of = newest.from === 'stored' ? stored?.matches : refined?.result.matches
  const matches = of?.get(spec.field) ?? []
  // Reading this session's own scores back, once saved, leaves them its own: what's in doubt
  // stays through the dialog closing. A scheme's run since has scores of its own.
  const own = newest.from === 'refined' || stored?.at === refined?.scoredAt
  if (!own || !refined || !found) return {stage: 'refined', matches}
  const review = needsReview({
    chunks: found.chunks,
    spec,
    concepts,
    scores: refined.result.scores,
    good: refined.result.thresholds.good,
    leftOut: refined.leftOut,
    settled,
  })
  return {stage: 'refined', matches, ...(review.length > 0 ? {review} : {})}
}

const NONE_BLOCKED: ReadonlySet<string> = new Set()

/** What the hook reads as it mounts, and what it read it for. */
type Read = {
  key: DocumentKey
  concepts: RunConcept[]
  record: SchemeRecord | null
  /** The document as saved, and its concepts' records: `null` if there's nothing stored to show. */
  saved: {document: RunDocument; records: ConceptRecord[]} | null
  /** Whether the embeddings projection names the document's type, and the concepts. */
  coverage: ReadonlyMap<string, Coverage>
}

/**
 * #### Use Document Matches
 * AutoTag in one field's input (D96): what its button offers and costs, the
 * countdown to refining, and the field's matches. The document's other fields
 * on the scheme share all of it but their own matches.
 *
 * It reads the scheme's concepts and calibration when it mounts, as the tree's
 * dialog opens, and the scores already saved for the document, with ordinary
 * queries. Only `run` searches. So a document a scheme's run has scored shows
 * its matches at once, and has nothing to search for until its text changes.
 *
 * It also reads what would stop a search (#304). The embeddings settings were
 * read as the Studio loaded and change outside it, so ones that stop a search
 * are read again before they're believed for good.
 *
 * `DocumentWatch` has to be mounted for the document, to say when its text
 * changed: until it has, `action` is `null`.
 *
 * @param scheme - the scheme document's id
 * @param schemeId - its `schemeId` field, which the fields' filters name
 * @param document - the document as the form holds it, saved or not
 */
export function useDocumentMatches({
  scheme,
  schemeId,
  document,
  field,
  perspective,
}: {
  scheme: string
  schemeId: string
  document: FormDocument
  field: string
  perspective: TaxonomyPerspective
}) {
  const holder = useDocumentMatchHolder()
  const schemeRun = useContext(SchemeRunContext)
  const autoTag = schemeRun?.autoTag
  const settled = schemeRun !== null && !schemeRun.settingsLoading
  const settings = schemeRun?.settings ?? null
  const projection = settings?.projection ?? null
  const recheckSettings = schemeRun?.recheckSettings
  const port = useTaxonomyDataPort()
  const readSchemeConcepts = port.useReadSchemeConcepts()
  const readRecords = port.useReadRecords()
  const readRunDocuments = port.useReadRunDocuments()
  const readTypeCoverage = port.useReadTypeCoverage()
  const marksRevision = holder?.marksRevision
  const noteMarks = holder?.noteMarks
  const {type, fields} = useDocumentType(document._type, schemeId)
  const specs = useMemo(() => runSpecs(fields), [fields])
  const key = useDocumentKey(scheme, document._id, perspective)
  const held = heldFor(holder, key)

  const [read, setRead] = useState<Read | null>(null)
  const [readError, setReadError] = useState<{error: unknown} | null>(null)
  useEffect(() => {
    // The projection says what a document's scores are kept under.
    if (!settled) return undefined
    let cancelled = false
    /** The concepts' records, with the document's marks, which need no calibration (#306). */
    const readMarked = async (concepts: RunConcept[]): Promise<ConceptRecord[]> => {
      const revision = marksRevision?.(key) ?? 0
      const {concepts: records} = await readRecords({concepts: concepts.map((c) => c.id)})
      if (!cancelled) {
        const marks = specs.map(({field: name}): [string, FieldMarks] => [
          name,
          fieldMarks(records, key.document, name),
        ])
        noteMarks?.(key, new Map(marks), revision)
      }
      return records
    }
    /**
     * The saved scores, on a calibrated scheme: without them, or the marks, there's still a search
     * to offer, so a failure is none.
     */
    const readSaved = async (
      concepts: RunConcept[],
      calibrated: boolean,
    ): Promise<Read['saved']> => {
      try {
        const [records, [document]] = await Promise.all([
          readMarked(concepts),
          calibrated
            ? readRunDocuments({
                specs,
                projection,
                perspective: key.perspective,
                ids: [key.document],
              })
            : [],
        ])
        return document ? {document, records} : null
      } catch (error) {
        console.warn('[autoTag] couldn’t read this document’s saved matches', error)
        return null
      }
    }
    Promise.all([
      // Only published concepts are evaluated (#289), as the tree offers only those.
      readSchemeConcepts({scheme: key.scheme, perspective: CONCEPTS_PERSPECTIVE}),
      readRecords({schemes: [key.scheme]}),
      readTypeCoverage({types: [document._type, 'skosConcept'], projection}),
    ])
      .then(async ([concepts, {schemes}, {coverage}]): Promise<Read> => {
        const record = schemes[0] ?? null
        return {
          key,
          concepts,
          record,
          saved: await readSaved(concepts, Boolean(record?.calibration)),
          coverage,
        }
      })
      .then(
        (next) => {
          if (cancelled) return
          setReadError(null)
          setRead(next)
        },
        (error: unknown) => {
          if (!cancelled) setReadError({error})
        },
      )
    return () => {
      cancelled = true
    }
  }, [
    settled,
    projection,
    specs,
    key,
    document._type,
    readSchemeConcepts,
    readRecords,
    readRunDocuments,
    readTypeCoverage,
    marksRevision,
    noteMarks,
  ])
  const context = read?.key === key ? read : null

  const rules = useMemo(
    () =>
      mergeRules(
        autoTag?.enabled ? autoTag.rules : DEFAULT_SELECTION_RULES,
        context?.record?.rules,
      ),
    [autoTag, context],
  )
  // What an author has pinned or blocked in each field, by the form as it stands: AutoTag has
  // nothing left to weigh there, so it isn't searched for or costed (#306).
  const allMarks = held.marks
  const {pinned, settled: settledIn} = useMemo(() => {
    const pins = new Map<string, ReadonlySet<string>>()
    const all = new Map<string, ReadonlySet<string>>()
    for (const {field: name, kind} of specs) {
      const fieldMarked = allMarks?.get(name)
      if (!fieldMarked) continue
      const inField = settledTerms(selectedConceptIds(kind, document[name]), fieldMarked)
      all.set(name, inField)
      pins.set(name, new Set([...inField].filter((concept) => fieldMarked.pinned.has(concept))))
    }
    return {pinned: pins, settled: all}
  }, [allMarks, specs, document])
  const source = useMemo(
    () => (context ? documentSource(document, specs, context.concepts, rules, settledIn) : null),
    [context, document, specs, rules, settledIn],
  )

  const calibrated = Boolean(context?.record?.calibration)
  const stored = useMemo(() => {
    const {concepts, record, saved} = context ?? {}
    if (!concepts || !saved || !record?.calibration) return null
    return storedMatches({
      scheme: key.scheme,
      concepts,
      document: saved.document,
      records: saved.records,
      calibration: record.calibration,
      floors: heldFloors(record),
      held: heldMatching(record),
      modelShift: heldModelShift(record),
      rules,
      now: new Date().toISOString(),
    })
  }, [context, key, rules])
  const [now, setNow] = useState(() => Date.now())
  const action: DocumentAction | null =
    source && context && held.fingerprint !== null
      ? documentAction({
          // An edit or a search since the last tick is later than it.
          now: Math.max(now, held.edited ?? 0, held.notEmbedded ?? 0),
          edited: held.edited,
          found: held.found?.at ?? null,
          refined: refinedAt({refined: held.refined, stored}),
          notEmbedded: held.notEmbedded,
          chunks: source.chunks.length,
          concepts: source.candidates.length,
          reachable: source.reachable,
          sure: source.sure,
          shortlistSize: rules.shortlistSize,
          calibrated,
        })
      : null
  // Ticks while time changes what's offered: to refining, or, on a calibrated scheme, to doing
  // both at once.
  const waiting =
    action?.action === 'refine'
      ? action.waitMs > 0
      : action?.action === 'find' && !action.refines && calibrated && held.edited !== null
  useEffect(() => {
    if (!waiting) return undefined
    const timer = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(timer)
  }, [waiting])

  const problems = useMemo(
    () => (context ? documentSetup({settings, coverage: context.coverage, fields}) : []),
    [context, settings, fields],
  )
  const setupStops = problems.length > 0
  useEffect(() => {
    if (setupStops) void recheckSettings?.()
  }, [setupStops, recheckSettings])
  // Not until there's an `action`: it may be that the saved matches are current, whatever the setup.
  const known = action !== null
  const unavailable = useMemo(() => {
    if (readError) return schemeUnread(readError.error)
    return known && setupStops ? problems : null
  }, [readError, known, setupStops, problems])
  const spec = specs.find((s) => s.field === field)
  const noConcepts = useMemo(
    () => Boolean(context && spec && fieldCandidates(spec, context.concepts, rules) === 0),
    [context, spec, rules],
  )

  const busy = held.busy !== null
  const canRun =
    unavailable === null &&
    !noConcepts &&
    action !== null &&
    action.action !== 'none' &&
    action.blocked === null &&
    !busy &&
    (action.action === 'find' || action.waitMs === 0)
  const run = useCallback(async () => {
    if (!holder || !source || !context || !action || action.action === 'none' || !canRun) return
    await holder.run({
      ...key,
      steps:
        action.action === 'find'
          ? {find: true, refine: action.refines}
          : {find: action.findsAgain, refine: true},
      estimate: action.searches,
      upTo: action.upTo,
      content: document,
      chunks: source.chunks,
      candidates: source.candidates,
      concepts: context.concepts,
      specs,
      rules,
      pinned,
      settled: settledIn,
    })
  }, [holder, source, context, action, canRun, key, document, specs, rules, pinned, settledIn])
  const cancel = useCallback(() => holder?.cancel(key), [holder, key])
  const save = useCallback(async () => holder?.save(key), [holder, key])

  // By what was found, not by all that's held, which changes at every search and edit.
  const {found, refined} = held
  const marks = allMarks?.get(field) ?? null
  const blocked = marks?.blocked ?? NONE_BLOCKED
  const matches = useMemo(
    () =>
      context
        ? withoutBlocked(
            fieldMatches({found, refined, stored}, spec, context.concepts, blocked),
            blocked,
          )
        : null,
    [found, refined, stored, spec, context, blocked],
  )
  // A record holds one mark for a document's field, so they're set where its scores are saved from:
  // the drafts view.
  const canMark = perspective === undefined
  const mark = useCallback(
    (concept: string, label: string, kind: MarkKind, set: boolean) => {
      if (canMark) void holder?.mark(key, {field, concept, kind, set, label})
    },
    [canMark, holder, key, field],
  )
  const newest = matches && newestResults({found, refined, stored})
  const arrival = newest && `${newest.from} ${newest.at}`

  return {
    /** What the button offers, or `null` while that's being read. */
    action,
    canRun,
    run,
    cancel,
    /** What it's searching for, and how far it's got; `null` when it isn't. */
    busy: held.busy,
    /** This field's matches, `null` with none saved or found. The last stay until others replace them. */
    matches,
    /** What's pinned and blocked in this field (#306), or `null` until it's read. */
    marks,
    /** Pin or block a concept in this field, or clear its mark. */
    mark,
    /** Not in a release's view. */
    canMark,
    /** Names what `matches` came from: another value is another set. */
    arrival,
    /** The scheme holds a calibration. `false` until it's read. */
    calibrated,
    /** Why the last search stopped, until the next starts. */
    error: held.error,
    /**
     * Why AutoTag's setup stops a search, or `null`. Matches still of the
     * document's text stand whatever it says: `action` is then `none`.
     */
    unavailable,
    /** This field has no concepts to take, whatever the document's others have. */
    noConcepts,
    /** The titles of the fields the document's text is read from. */
    contentTitles: useMemo(() => contentTitles(type, specs), [type, specs]),
    /** Why the refined matches couldn't be saved, until they are or the next search starts. */
    saveError: held.saveError,
    /** They're of text that isn't the document's, so they weren't saved (D120). */
    olderText: newest?.from === 'refined' && Boolean(refined?.stale),
    /** Save them again, for no searches. */
    save,
    saving: held.saving,
  }
}
