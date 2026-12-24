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
import {documentSource, foundMatches} from '../core/autoTag/documentSource'
import {schemeFields, type SchemaTypeLike} from '../core/autoTag/fields'
import {CONCEPTS_PERSPECTIVE} from '../core/autoTag/published'
import type {FieldMatches} from '../core/autoTag/matchChips'
import {
  heldFloors,
  heldMatching,
  heldModelShift,
  type ConceptRecord,
  type SchemeRecord,
} from '../core/autoTag/records'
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
import type {TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

/** A document as its form holds it. */
export type FormDocument = Readonly<Record<string, unknown>> & {_id: string; _type: string}

/** How often the countdown is worked out. */
const TICK_MS = 1000

/** #### Use Document Specs: every AutoTag field a document's type has on the scheme. */
export function useDocumentSpecs(documentType: string, schemeId: string): RunFieldSpec[] {
  const schema = useSchema()
  return useMemo(() => {
    const type = schema.get(documentType) as unknown as SchemaTypeLike | undefined
    return type ? runSpecs(schemeFields([type], schemeId)) : []
  }, [schema, documentType, schemeId])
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
): FieldMatches | null {
  const newest = newestResults({found, refined, stored})
  if (!spec || !newest) return null
  if (newest.from === 'found') {
    const matches = foundMatches(found?.chunks ?? [], spec, concepts)
    return {stage: 'found', concepts: matches.map((m) => m.concept)}
  }
  const of = newest.from === 'stored' ? stored?.matches : refined?.result.matches
  return {stage: 'refined', matches: of?.get(spec.field) ?? []}
}

/** What the hook reads as it mounts, and what it read it for. */
type Read = {
  key: DocumentKey
  concepts: RunConcept[]
  record: SchemeRecord | null
  /** The document as saved, and its concepts' records: `null` if there's nothing stored to show. */
  saved: {document: RunDocument; records: ConceptRecord[]} | null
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
  const projection = schemeRun?.settings?.projection ?? null
  const port = useTaxonomyDataPort()
  const readSchemeConcepts = port.useReadSchemeConcepts()
  const readRecords = port.useReadRecords()
  const readRunDocuments = port.useReadRunDocuments()
  const specs = useDocumentSpecs(document._type, schemeId)
  const key = useDocumentKey(scheme, document._id, perspective)
  const held = heldFor(holder, key)

  const [read, setRead] = useState<Read | null>(null)
  const [readError, setReadError] = useState<{error: unknown} | null>(null)
  useEffect(() => {
    // The projection says what a document's scores are kept under.
    if (!settled) return undefined
    let cancelled = false
    /** The saved scores: without them there's still a search to offer, so a failure is none. */
    const readSaved = async (concepts: RunConcept[]): Promise<Read['saved']> => {
      try {
        const [records, [document]] = await Promise.all([
          readRecords({concepts: concepts.map((c) => c.id)}),
          readRunDocuments({
            specs,
            projection,
            perspective: key.perspective,
            ids: [key.document],
          }),
        ])
        return document ? {document, records: records.concepts} : null
      } catch (error) {
        console.warn('[autoTag] couldn’t read this document’s saved matches', error)
        return null
      }
    }
    Promise.all([
      // Only published concepts are evaluated (#289), as the tree offers only those.
      readSchemeConcepts({scheme: key.scheme, perspective: CONCEPTS_PERSPECTIVE}),
      readRecords({schemes: [key.scheme]}),
    ])
      .then(async ([concepts, {schemes}]): Promise<Read> => {
        const record = schemes[0] ?? null
        return {
          key,
          concepts,
          record,
          saved: record?.calibration ? await readSaved(concepts) : null,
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
  }, [settled, projection, specs, key, readSchemeConcepts, readRecords, readRunDocuments])
  const context = read?.key === key ? read : null

  const rules = useMemo(
    () =>
      mergeRules(
        autoTag?.enabled ? autoTag.rules : DEFAULT_SELECTION_RULES,
        context?.record?.rules,
      ),
    [autoTag, context],
  )
  const source = useMemo(
    () => (context ? documentSource(document, specs, context.concepts, rules) : null),
    [context, document, specs, rules],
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
          branches: source.branches,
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

  const busy = held.busy !== null
  const canRun =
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
    })
  }, [holder, source, context, action, canRun, key, document, specs, rules])
  const cancel = useCallback(() => holder?.cancel(key), [holder, key])

  const spec = specs.find((s) => s.field === field)
  // By what was found, not by all that's held, which changes at every search and edit.
  const {found, refined} = held
  const matches = useMemo(
    () => (context ? fieldMatches({found, refined, stored}, spec, context.concepts) : null),
    [found, refined, stored, spec, context],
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
    /** Names what `matches` came from: another value is another set. */
    arrival,
    /** Every concept refining scored, for telling a mixed result (#305). */
    scores: held.refined?.result.scores ?? null,
    /** Close matches refining couldn't score: new or edited since the scheme's refresh (#305). */
    leftOut: held.refined?.leftOut ?? [],
    /** The scheme holds a calibration. `false` until it's read. */
    calibrated,
    /** Why the last search stopped, until the next starts. */
    error: held.error,
    /** Why the scheme couldn't be read: there's no `action` without it. */
    readError,
    saveError: held.saveError,
  }
}
