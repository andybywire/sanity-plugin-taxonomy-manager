import {useToast} from '@sanity/ui/toast'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import {markFailed, withFieldMark, type FieldMarks} from '../core/autoTag/marks'
import {CONCEPTS_PERSPECTIVE} from '../core/autoTag/published'
import {heldFloors, heldMatching, heldModelShift, type MarkKind} from '../core/autoTag/records'
import {markClear, markWrite} from '../core/autoTag/recordWrites'
import {assembleRefine, driveRefine, planRefine, type Refined} from '../core/autoTag/refine'
import type {RunConcept} from '../core/autoTag/run'
import type {RunFieldSpec} from '../core/autoTag/runQueries'
import type {AutoTagRules} from '../core/autoTag/selection'
import {COLD_STOP, type ChunkScore} from '../core/autoTag/shortlist'
import type {DriveProgress} from '../core/autoTag/drive'
import type {TaxonomyPerspective} from '../core/ports'
import {useTaxonomyDataPort} from '../seams/TaxonomyPortContext'

import {SchemeRunContext} from './SchemeRunProvider'

/** One document's matches from one scheme, in one perspective: what its fields share. */
export type DocumentKey = {
  /** The scheme document's published id. */
  scheme: string
  /** The document's published id. */
  document: string
  perspective: TaxonomyPerspective
}

const keyOf = ({scheme, document, perspective}: DocumentKey) =>
  JSON.stringify([scheme, document, perspective ?? null])

/** Where one document's matches stand. Times in ms. */
export type HeldDocument = {
  /** Of the text watched, as last seen (`watchedFingerprint`). */
  fingerprint: string | null
  /** When that text last changed, or was last saved before any change was seen. */
  edited: number | null
  /**
   * What Find matches found, when it read the text, and what each field had
   * pinned then, which it doesn't show matches for (#306).
   */
  found: {
    at: number
    chunks: ChunkScore[][]
    pinned: ReadonlyMap<string, ReadonlySet<string>>
  } | null
  /**
   * What Rank matches made of it, with the concepts it couldn't score. `at` is
   * when it read the document; `scoredAt`, what its scores are dated once saved;
   * `stale`, that they're of text that isn't the document's, so aren't saved.
   */
  refined: {
    at: number
    scoredAt: number
    result: Refined
    leftOut: string[]
    stale: boolean
  } | null
  /** When a refine last found the document not embedded yet. */
  notEmbedded: number | null
  /**
   * The text a refine was stopped for, as `fingerprint` has it, since Sanity
   * still held an earlier one: the next refine of the same text goes on.
   */
  stoppedFor: string | null
  /** What it's searching for now, and how far it's got. `upTo` when its estimate is a ceiling. */
  busy: {step: 'find' | 'refine'; progress: DriveProgress; upTo: boolean} | null
  /** Why the last search stopped, until the next starts. */
  error: {error: unknown} | null
  /** The refined scores couldn't be saved: they still stand here. */
  saveError: {error: unknown} | null
  /** They're being saved again. */
  saving: boolean
  /**
   * What's pinned and blocked in each of its fields (#306), as last read or set
   * here; `null` until a field's tree has read them.
   */
  marks: ReadonlyMap<string, FieldMarks> | null
}

const NEW: HeldDocument = {
  fingerprint: null,
  edited: null,
  found: null,
  refined: null,
  notEmbedded: null,
  stoppedFor: null,
  busy: null,
  error: null,
  saveError: null,
  saving: false,
  marks: null,
}

const NO_MARKS: FieldMarks = {pinned: new Set(), blocked: new Set()}

/** What to search for, as the button offered it (`documentAction`). */
export type DocumentRequest = DocumentKey & {
  /** Search the text, refine, or both, in that order. */
  steps: {find: boolean; refine: boolean}
  /** The most it can spend, as the button said. */
  estimate: number
  /** The estimate is a ceiling, not the exact cost. */
  upTo: boolean
  /** The document as the form holds it: what Sanity should have embedded. */
  content: Readonly<Record<string, unknown>>
  /** The document's text, for Find matches. */
  chunks: readonly string[]
  /** The candidate concepts' published ids. */
  candidates: readonly string[]
  concepts: readonly RunConcept[]
  /** The document type's AutoTag fields on the scheme. */
  specs: readonly RunFieldSpec[]
  rules: AutoTagRules
  /** By field, what an author has pinned, and all they've settled, as the cost left out (#306). */
  pinned: ReadonlyMap<string, ReadonlySet<string>>
  settled: ReadonlyMap<string, ReadonlySet<string>>
}

export type DocumentMatchHolder = {
  documents: ReadonlyMap<string, HeldDocument>
  /**
   * Say what a document's watched text is now. The first time, it was last
   * edited when it was last saved; after that, a change is an edit, now.
   */
  note: (key: DocumentKey, fingerprint: string, saved: number | null) => void
  run: (request: DocumentRequest) => Promise<void>
  cancel: (key: DocumentKey) => void
  /** Save the refined scores again, after a write that failed. It searches for nothing. */
  save: (key: DocumentKey) => Promise<void>
  /** Which reading of a document's marks this is: another once one is set (`noteMarks`). */
  marksRevision: (key: DocumentKey) => number
  /** Hold the marks read, unless one was set since the reading began. */
  noteMarks: (key: DocumentKey, marks: ReadonlyMap<string, FieldMarks>, revision: number) => void
  /** Pin or block a concept in a field, or clear its mark. It shows at once, and is saved at once. */
  mark: (key: DocumentKey, change: MarkChange) => Promise<void>
}

export type MarkChange = {
  field: string
  /** The concept's published id. */
  concept: string
  kind: MarkKind
  /** Set it, or clear it. */
  set: boolean
  /** The concept's label, to say it couldn't be saved. None for a mark cleared as its field changed. */
  label: string | null
}

const DocumentMatchContext = createContext<DocumentMatchHolder | null>(null)

/** Whether there's a holder: apart from what it holds, which changes at every keystroke (D127). */
const AutoTagOnContext = createContext(false)

/** #### Use Auto Tag On: whether AutoTag is on for the Studio. It never redraws what asks. */
export const useAutoTagOn = () => useContext(AutoTagOnContext)

/** #### Use Document Match Holder: `null` when AutoTag is off for the Studio. */
export const useDocumentMatchHolder = () => useContext(DocumentMatchContext)

/** #### Held For: one document's state, a new one before anything is held. */
export const heldFor = (holder: DocumentMatchHolder | null, key: DocumentKey): HeldDocument =>
  holder?.documents.get(keyOf(key)) ?? NEW

/**
 * #### Document Match Provider
 * Holds each document's matches above the Studio (D96), inside the scheme
 * run's holder, whose embeddings settings it reads. So every field on a
 * document shares one search and its results, and closing the tree's dialog
 * stops nothing.
 *
 * - **One search at a time for a document,** whichever field asked. A scheme
 *   run elsewhere doesn't hold it back: it's a handful of searches.
 * - **Times are taken when a step starts,** so an edit made while it searches
 *   counts as one it hasn't read.
 * - **Refined scores are saved only from the drafts view.** A record holds one
 *   entry for a document, and a release's version would take the draft's place.
 *   A scheme run that finishes in the meantime writes its records whole, and
 *   the entry may go: the next refresh then scores the document again.
 * - **Scores that couldn't be saved can be saved again** from what's held
 *   (#304), since searching for them again would be billed.
 * - **Pins and blocks are saved as they're set** (#306), in the concepts' records
 *   and not the document's draft, one after another. One that can't be saved is
 *   put back, and says so.
 * - **Text that isn't what Sanity embedded stops a refine once** (D96). The next
 *   goes on, in case the two never match, and what it scores isn't saved.
 */
export function DocumentMatchProvider({children}: {children?: ReactNode}) {
  const port = useTaxonomyDataPort()
  const projection = useContext(SchemeRunContext)?.settings?.projection ?? null
  const chunkSearch = port.useChunkSearch()
  const forwardSearch = port.useForwardSearch()
  const readRunDocuments = port.useReadRunDocuments()
  const readRecords = port.useReadRecords()
  const writeRecords = port.useWriteRecords()

  const [documents, setDocuments] = useState<ReadonlyMap<string, HeldDocument>>(() => new Map())
  // As callbacks need it, ahead of the next render.
  const current = useRef<ReadonlyMap<string, HeldDocument>>(documents)
  const searching = useRef(new Map<string, AbortController>())
  const mounted = useRef(false)
  useEffect(() => {
    const controllers = searching.current
    mounted.current = true
    return () => {
      mounted.current = false
      controllers.forEach((controller) => controller.abort())
    }
  }, [])

  const update = useCallback((id: string, change: Partial<HeldDocument>) => {
    const held = current.current.get(id) ?? NEW
    current.current = new Map(current.current).set(id, {...held, ...change})
    if (mounted.current) setDocuments(current.current)
  }, [])

  const note = useCallback(
    (key: DocumentKey, fingerprint: string, saved: number | null) => {
      const id = keyOf(key)
      const seen = current.current.get(id)?.fingerprint ?? null
      if (seen === fingerprint) return
      update(id, {fingerprint, edited: seen === null ? saved : Date.now()})
    },
    [update],
  )

  const cancel = useCallback((key: DocumentKey) => searching.current.get(keyOf(key))?.abort(), [])

  const save = useCallback(
    async (key: DocumentKey) => {
      const id = keyOf(key)
      const {refined, saveError, saving, busy} = current.current.get(id) ?? NEW
      if (!refined || !saveError || saving || busy) return
      update(id, {saving: true})
      let failure: HeldDocument['saveError'] = null
      try {
        await writeRecords(refined.result.mutations)
      } catch (error) {
        failure = {error}
      }
      // A search begun since has cleared the failure, and has scores of its own to save.
      const still = current.current.get(id)?.saveError === saveError
      update(id, {saving: false, ...(still ? {saveError: failure} : {})})
    },
    [update, writeRecords],
  )

  // Ahead of the next render, as `current` is: a reading begun before a mark was set is out of date.
  const revisions = useRef(new Map<string, number>())
  const marksRevision = useCallback(
    (key: DocumentKey) => revisions.current.get(keyOf(key)) ?? 0,
    [],
  )
  const noteMarks = useCallback(
    (key: DocumentKey, marks: ReadonlyMap<string, FieldMarks>, revision: number) => {
      if (marksRevision(key) === revision) update(keyOf(key), {marks})
    },
    [marksRevision, update],
  )
  /** Each document's marks go one at a time, so they land in the order they were set. */
  const marking = useRef(new Map<string, Promise<void>>())
  const toast = useToast()
  const mark = useCallback(
    async (key: DocumentKey, {field, concept, kind, set, label}: MarkChange) => {
      const id = keyOf(key)
      const show = (as: MarkKind | null) => {
        revisions.current.set(id, (revisions.current.get(id) ?? 0) + 1)
        const {marks} = current.current.get(id) ?? NEW
        const next = withFieldMark(marks?.get(field) ?? NO_MARKS, concept, as)
        update(id, {marks: new Map(marks).set(field, next)})
      }
      show(set ? kind : null)
      const {document} = key
      const saved = (marking.current.get(id) ?? Promise.resolve())
        .then(() =>
          writeRecords(
            set
              ? markWrite(concept, {doc: document, field, kind, at: new Date().toISOString()})
              : markClear(concept, {doc: document, field}),
          ),
        )
        .catch((error: unknown) => {
          // A mark its field has outgrown means nothing: left in the record, it's cleared next time.
          if (label === null) {
            console.warn('[autoTag] couldn’t clear a mark its field has outgrown', error)
            return
          }
          show(set ? null : kind)
          const {title, text} = markFailed(label, kind, set, error)
          toast.push({status: 'error', title, description: text, closable: true})
        })
      marking.current.set(id, saved)
      await saved
    },
    [toast, update, writeRecords],
  )

  const run = useCallback(
    async (request: DocumentRequest) => {
      const {scheme, document, perspective, steps, concepts, specs, rules} = request
      const id = keyOf(request)
      if (searching.current.has(id)) return
      const controller = new AbortController()
      const {signal} = controller
      searching.current.set(id, controller)
      let spent = 0
      let {estimate, upTo} = request
      const searchingFor = (step: 'find' | 'refine') =>
        update(id, {busy: {step, progress: {spent, estimate}, upTo}})
      const at = Date.now()
      try {
        update(id, {error: null, saveError: null})
        if (steps.find) {
          searchingFor('find')
          const chunks: ChunkScore[][] = []
          for (const text of request.chunks) {
            spent++
            chunks.push(
              await chunkSearch({
                text,
                concepts: request.candidates,
                // Only published concepts are evaluated (#289).
                perspective: CONCEPTS_PERSPECTIVE,
              }),
            )
            if (signal.aborted) return
            searchingFor('find')
          }
          update(id, {found: {at, chunks, pinned: request.pinned}})
        }
        const {found, fingerprint, stoppedFor} = current.current.get(id) ?? NEW
        if (!steps.refine || !found) return

        searchingFor('refine')
        const [[saved], records] = await Promise.all([
          readRunDocuments({specs, projection, perspective, ids: [document]}),
          readRecords({concepts: concepts.map((c) => c.id), schemes: [scheme]}),
        ])
        if (signal.aborted) return
        // Never saved in this view, or saved with no text yet, so Sanity has nothing to embed.
        if (!saved || saved.blank) {
          update(id, {notEmbedded: Date.now()})
          return
        }
        const schemeRecord = records.schemes.find((r) => r.scheme === scheme) ?? null
        const calibration = schemeRecord?.calibration
        if (!calibration) throw new Error('This scheme has no calibration to rank matches with.')
        const input = {
          scheme,
          concepts,
          document: saved,
          records: records.concepts,
          calibration,
          floors: heldFloors(schemeRecord),
          held: heldMatching(schemeRecord),
          modelShift: heldModelShift(schemeRecord),
          rules,
          settled: request.settled,
        }
        const plan = planRefine(input, found.chunks)
        const before = spent
        estimate = before + plan.requests.length
        // It stops once results go cold, so a long list is a ceiling still.
        upTo = plan.requests.length > COLD_STOP
        const driven = await driveRefine(
          document,
          plan.requests,
          (forward, embeddedText) => forwardSearch({...forward, perspective, embeddedText}),
          {
            signal,
            document: request.content,
            acceptStale: fingerprint !== null && stoppedFor === fingerprint,
            bar: plan.bar,
            onProgress: (progress) => {
              spent = before + progress.spent
              searchingFor('refine')
            },
          },
        )
        if (driven.status === 'aborted') return
        if (driven.status === 'failed') throw driven.error
        if (driven.status === 'not-embedded') {
          const stopped = driven.reason === 'stale' ? {stoppedFor: fingerprint} : {}
          update(id, {notEmbedded: Date.now(), ...stopped})
          return
        }
        const scoredAt = Date.now()
        const result = assembleRefine(
          {...input, now: new Date(scoredAt).toISOString()},
          driven.results,
        )
        const {stale} = driven
        update(id, {
          refined: {at, scoredAt, result, leftOut: plan.leftOut, stale},
          notEmbedded: null,
        })
        // Scores of other text, kept under this one's, would read as its own.
        if (perspective !== undefined || stale) return
        try {
          await writeRecords(result.mutations)
        } catch (error) {
          update(id, {saveError: {error}})
        }
      } catch (error) {
        if (!signal.aborted) update(id, {error: {error}})
      } finally {
        searching.current.delete(id)
        update(id, {busy: null})
      }
    },
    [chunkSearch, forwardSearch, projection, readRecords, readRunDocuments, update, writeRecords],
  )

  const holder = useMemo(
    () => ({documents, note, run, cancel, save, marksRevision, noteMarks, mark}),
    [documents, note, run, cancel, save, marksRevision, noteMarks, mark],
  )
  return (
    <AutoTagOnContext.Provider value>
      <DocumentMatchContext.Provider value={holder}>{children}</DocumentMatchContext.Provider>
    </AutoTagOnContext.Provider>
  )
}
