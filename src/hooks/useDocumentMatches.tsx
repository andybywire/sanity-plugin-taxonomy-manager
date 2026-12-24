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
import type {SchemeRecord} from '../core/autoTag/records'
import type {RunConcept} from '../core/autoTag/run'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import {DEFAULT_SELECTION_RULES} from '../core/autoTag/selection'
import {runSpecs} from '../core/autoTag/status'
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
  return useMemo(
    () => ({
      scheme: getPublishedId(DocumentId(scheme)),
      document: getPublishedId(DocumentId(documentId)),
      perspective,
    }),
    [scheme, documentId, perspective],
  )
}

type Results = Pick<HeldDocument, 'found' | 'refined'>

/** Whether the last search refined, rather than only found. */
const isRefined = ({found, refined}: Results) =>
  refined !== null && (!found || refined.at >= found.at)

function fieldMatches(
  {found, refined}: Results,
  spec: RunFieldSpec | undefined,
  concepts: readonly RunConcept[],
): FieldMatches | null {
  if (!spec) return null
  if (refined && isRefined({found, refined})) {
    return {stage: 'refined', matches: refined.result.matches.get(spec.field) ?? []}
  }
  return found
    ? {
        stage: 'found',
        concepts: foundMatches(found.chunks, spec, concepts).map((m) => m.concept),
      }
    : null
}

/**
 * #### Use Document Matches
 * AutoTag in one field's input (D96): what its button offers and costs, the
 * countdown to refining, and the field's matches. The document's other fields
 * on the scheme share all of it but their own matches.
 *
 * It reads the scheme's concepts and calibration when it mounts, as the tree's
 * dialog opens, with ordinary queries. Only `run` searches.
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
  const autoTag = useContext(SchemeRunContext)?.autoTag
  const port = useTaxonomyDataPort()
  const readSchemeConcepts = port.useReadSchemeConcepts()
  const readRecords = port.useReadRecords()
  const specs = useDocumentSpecs(document._type, schemeId)
  const key = useDocumentKey(scheme, document._id, perspective)
  const held = heldFor(holder, key)

  const [read, setRead] = useState<{
    scheme: string
    concepts: RunConcept[]
    record: SchemeRecord | null
  } | null>(null)
  const [readError, setReadError] = useState<{error: unknown} | null>(null)
  const publishedScheme = key.scheme
  useEffect(() => {
    let cancelled = false
    Promise.all([
      // Only published concepts are evaluated (#289), as the tree offers only those.
      readSchemeConcepts({scheme: publishedScheme, perspective: CONCEPTS_PERSPECTIVE}),
      readRecords({schemes: [publishedScheme]}),
    ]).then(
      ([concepts, {schemes}]) => {
        if (cancelled) return
        setReadError(null)
        setRead({scheme: publishedScheme, concepts, record: schemes[0] ?? null})
      },
      (error: unknown) => {
        if (!cancelled) setReadError({error})
      },
    )
    return () => {
      cancelled = true
    }
  }, [publishedScheme, readSchemeConcepts, readRecords])
  const context = read?.scheme === publishedScheme ? read : null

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
  const [now, setNow] = useState(() => Date.now())
  const action: DocumentAction | null =
    source && context && held.fingerprint !== null
      ? documentAction({
          // An edit or a search since the last tick is later than it.
          now: Math.max(now, held.edited ?? 0, held.notEmbedded ?? 0),
          edited: held.edited,
          found: held.found?.at ?? null,
          refined: held.refined?.at ?? null,
          notEmbedded: held.notEmbedded,
          chunks: source.chunks.length,
          concepts: source.candidates.length,
          existing: source.existing,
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
    () => (context ? fieldMatches({found, refined}, spec, context.concepts) : null),
    [found, refined, spec, context],
  )
  const arrival = !matches
    ? null
    : isRefined(held)
      ? `refined ${refined?.at}`
      : `found ${found?.at}`

  return {
    /** What the button offers, or `null` while that's being read. */
    action,
    canRun,
    run,
    cancel,
    /** What it's searching for, and how far it's got; `null` when it isn't. */
    busy: held.busy,
    /** This field's matches, or `null` before any. The last stay until a search replaces them. */
    matches,
    /** Names the search `matches` came from: another value is another set. */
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
