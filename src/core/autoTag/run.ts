/**
 * #### Scheme Run
 * Scenario 2's engine: tagging a set of content with a whole scheme. Given the
 * scheme's concepts, the documents in scope, Auto Tag's records and the run's
 * choices, it decides what to search, then, with the answers, assembles the
 * scores, plans every field, and plans the record writes. The hook that sends
 * the searches through the data port drives it; nothing here searches.
 *
 * **What a run searches** (`auto-tag-direction.md` → Matching, Cost):
 *
 * - **A full pass,** when there's no calibration yet or the user recalibrates
 *   (D12): a forward search per candidate over every document, the matrix
 *   calibration needs.
 * - **Every forward search goes in groups of 199 documents** (#281): one
 *   semantic search scores only the 200 nearest its query (D62), so each group
 *   and the concept's own document make 200. A full pass costs one search per
 *   candidate for every 199 documents.
 * - **Otherwise only what changed.** A concept whose query text changed, or
 *   that has no record current for this scheme, is searched over every
 *   document. Documents none of the scheme's current records keep for it,
 *   because they are new or were edited, are scored the cheaper of two ways
 *   (#282):
 *   - **From their own text** (`./shortlist`): each one's chunks, then one
 *     forward search per shortlisted concept, shared by every document that
 *     shortlisted it. Each branch the document's fields use is shortlisted
 *     too, from the same chunks (#275), so a branch field isn't left with what
 *     the scheme-wide shortlist happened to catch. Cheaper for a few documents.
 *   - **Narrowed:** every other candidate's forward search over just them, in
 *     groups of 199. It scores every candidate, so it wins a tie, and a
 *     document with no text to chunk is scored this way. Cheaper for many: D41
 *     dropped it when one search scored every document, so it always cost a
 *     full pass; with groups (D62, #281) it costs a search per candidate for
 *     every 199 changed documents.
 * - **An update that would cost as much as a full pass is one** (D41): the
 *   same searches, one per candidate for every 199 documents, so every stored
 *   score is refreshed. It holds the calibration.
 * - **Nothing changed costs nothing.** Every field is still planned, from
 *   stored scores.
 *
 * **Scores** come fresh where searched, and from the records where both the
 * concept's query and the document are unchanged (`currentScores`). Each
 * document keeps its best {@link RETAINED_PER_DOCUMENT} concepts' scores,
 * ranked within this scheme, its best as many within each branch its fields
 * are filtered to (#275), and its existing tags' scores (#254), and the
 * records name the scheme as keeping them;
 * a concept another scheme shares keeps that scheme's entries too (#251). A
 * concept re-queried alone is kept for the documents where it ranks among
 * those; other concepts' entries aren't evicted, so a document can briefly
 * hold one more, until the next full pass.
 *
 * **A run doesn't select; it holds what selection needs** (#260): each field's
 * candidates and state. {@link selectRun} selects from them on demand, under
 * whatever the panel's controls set (D46). The choices change only selection,
 * never what is searched or what the records hold, so a run is scored once and
 * every choice is made after it. Each document's candidates are held as its
 * records keep them, its best {@link RETAINED_PER_DOCUMENT}, its best within
 * each of its fields' branches and its existing tags, so a run selects exactly
 * what a later rebuild from stored scores would.
 *
 * The estimate is an upper bound, and a run over the cap is refused (Andy,
 * 2026-12-07): `planRun` reports it, and the caller doesn't start.
 *
 * Pure.
 */

import {
  calibrate,
  measureFloors,
  modelShift,
  pairShares,
  type Calibration,
  type CurrentShares,
  type Floors,
  type ModelShift,
} from './calibration'
import {conceptFingerprint} from './fingerprint'
import type {ScoreMatrix} from './matrix'
import {conceptQueryText, type ConceptText, hasQueryText} from './query'
import {
  calibrationWrite,
  floorsWrite,
  bytesOf,
  modelShiftWrite,
  RECORD_BATCH_BYTES,
  leftoverClear,
  scoresAppend,
  scoresWrite,
  scoreWrite,
  type RecordMutation,
} from './recordWrites'
import {branchMembers} from './branch'
import {
  currentScores,
  emptyConceptRecord,
  fieldMarks,
  isCurrentFor,
  RETAINED_PER_DOCUMENT,
  type HeldMatching,
  type HeldModelShift,
  withScores,
  type ConceptRecord,
} from './records'
import {anchored} from './scale'
import {
  FORWARD_GROUP_SIZE,
  forwardGroupCount,
  forwardGroups,
  isScored,
  type ForwardScores,
} from './search'
import {
  DEFAULT_SELECTION_OPTIONS,
  isCandidateConcept,
  planField,
  selectionRulesProblems,
  type Candidate,
  type FieldPlan,
  type FieldState,
  type SelectionContext,
  type SelectionOptions,
  type AutoTagRules,
  type SelectionRules,
} from './selection'
import {forwardConcepts, shortlistConcepts, type ChunkScore} from './shortlist'
import {settledTerms} from './marks'

/** One of the scheme's concepts, as a run reads it. */
export type RunConcept = ConceptText & {
  /** Published id. */
  id: string
  /** The concept's `conceptId`, which a branch filter names its branch by (#256). */
  conceptId?: string | null
  top: boolean
  hasNarrower: boolean
  /** Its broader concepts in the scheme, by id. */
  broader: readonly string[]
}

/** One field of a document in scope. */
export type RunField = {
  field: string
  existing: readonly string[]
  limit: number | null
  /** The branch its filter names, when it has one: it takes only that branch's terms (#256). */
  branchId?: string
}

/** One document in scope. */
export type RunDocument = {
  /** Published id. */
  id: string
  /** Its document type. */
  type: string
  /**
   * When it was created and last updated (`_createdAt`, `_updatedAt`), as
   * read (#297): the Staging Preview, and staging's batches, order documents
   * by them (D76). Absent where a read didn't carry them.
   */
  createdAt?: string
  updatedAt?: string
  /** Of what the index embeds (`documentFingerprint`). */
  fingerprint: string
  /** Its text, chunked from the field's content fields (`chunkContent`). */
  chunks: readonly string[]
  /** The fields being tagged. */
  fields: readonly RunField[]
  /** It has no text, so Sanity has nothing to embed and no search can score it (D118). */
  blank?: true
}

/**
 * #### With Text
 * The documents a run can score, and how many it can't, having no text (D118).
 * Left in, one was never scored, so it stayed new, and every refresh paid to
 * search for it again.
 */
export function withText(documents: readonly RunDocument[]): {
  documents: RunDocument[]
  blank: number
} {
  const some = documents.filter((document) => !document.blank)
  return {documents: some, blank: documents.length - some.length}
}

/** When a document was created and last updated, as far as its read said. */
export type DocumentDates = Pick<RunDocument, 'createdAt' | 'updatedAt'>

/** The documents' dates, by published id: only those whose read had either. */
function datesOf(documents: readonly RunDocument[]): Map<string, DocumentDates> {
  const dates = new Map<string, DocumentDates>()
  for (const {id, createdAt, updatedAt} of documents) {
    if (createdAt === undefined && updatedAt === undefined) continue
    dates.set(id, {
      ...(createdAt === undefined ? {} : {createdAt}),
      ...(updatedAt === undefined ? {} : {updatedAt}),
    })
  }
  return dates
}

export type RunInput = {
  /** The scheme document's published id, whose record holds the calibration. */
  scheme: string
  concepts: readonly RunConcept[]
  documents: readonly RunDocument[]
  /** How many documents were left out, having no text ({@link withText}). */
  blank?: number
  /** The concepts' records, as read. */
  records: readonly ConceptRecord[]
  /** The scheme's held calibration, or `null` before its first pass. */
  calibration: Calibration | null
  /** The scheme's rules: the project's, with the scheme's overrides. */
  rules: AutoTagRules
  recalibrate: boolean
  /** The most searches the run may spend. */
  cap: number
  /** The scheme's held floors, or `null` before a full pass has measured them (#266). */
  floors: Floors | null
  /** The matching settings and thresholds last staged under, or `null` before any (#267). */
  held: HeldMatching | null
  /** The embedding-model change a run saw, held until a calibration, or `null` (#276). */
  modelShift: HeldModelShift | null
}

export type RunPlan = {
  mode: 'full' | 'incremental' | 'none'
  calibrate: boolean
  /**
   * Set when the run calibrates though nobody asked it to: a refresh whose
   * searches are a full pass's, so the calibration comes with them (#303, D95).
   */
  calibrationIncluded?: boolean
  /** Candidate concepts, in the scheme's order (D11). */
  candidates: string[]
  /** Concepts searched over every document. */
  staleConcepts: string[]
  /** Documents no current record has scored. */
  staleDocuments: string[]
  /**
   * How the stale documents are scored by the other candidates, when a full
   * pass doesn't score them, whichever costs less (#282): from their own text,
   * `'shortlist'`; or by every other candidate, narrowed to them, `'forward'`.
   */
  documentPath: 'shortlist' | 'forward' | null
  /** Searches, at most. */
  estimate: number
  /** True when the estimate is over the cap: the run is refused. */
  overCap: boolean
  /** What changed since the records were written, whatever the mode (D34). */
  changes: RunChanges
  /** How many documents it leaves out for having no text (D118), when there are any. */
  blank?: number
}

/** A document in scope, by published id, with its type. */
export type DocumentRef = {id: string; type: string}

/**
 * What changed since the records were written, for the panel's info boxes
 * (D30, D34). Worked out from the records the plan reads; nothing is stored.
 * Only this scheme's entries count (#251).
 *
 * - **A document is added** when no record keeps it for this scheme, and
 *   **edited** when they keep it only under older fingerprints: what the index
 *   embeds of it has changed. A document re-scored only because the concepts
 *   that kept it were edited is neither.
 * - **A concept is added** when no run has scored it, or none of this
 *   scheme's has under its current text, and **edited** when it was scored
 *   under other query text.
 *
 * In the scheme's order for concepts, and the read's for documents.
 */
export type RunChanges = {
  concepts: {added: string[]; edited: string[]}
  documents: {added: DocumentRef[]; edited: DocumentRef[]}
}

/** A forward search to send, before the caller adds its perspective. */
export type ForwardRequest = {concept: string; text: string; scope: {ids: string[]}}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0)

/** The concepts that may be candidates, in the scheme's order. */
const candidatesOf = (input: RunInput) => input.concepts.filter((c) => isCandidate(input, c))

/** Whether the scheme's rules let a concept be a candidate (D11), and it has text to match on (D121). */
export const isCandidate = (
  input: {rules: Pick<AutoTagRules, 'topConcepts'>},
  concept: RunConcept,
): boolean => isCandidateConcept(concept, input.rules) && hasQueryText(concept)

/** A concept's record, if it answers the concept's current query for this scheme. */
export function currentRecord(
  input: Pick<RunInput, 'records' | 'scheme'>,
  concept: RunConcept,
): ConceptRecord | null {
  const record = input.records.find((r) => r.concept === concept.id)
  return record && isCurrentFor(record, conceptFingerprint(concept), input.scheme) ? record : null
}

/** The concepts in play for a document's shortlist: its existing tags among them. */
function existingInPlay(document: RunDocument, inPlay: ReadonlySet<string>): string[] {
  return [...new Set(document.fields.flatMap((f) => f.existing))].filter((c) => inPlay.has(c))
}

/**
 * What each document's authors have settled in every field that could take it
 * (#306): pinned where it's held, or blocked. One search for it, narrowed to
 * the document, would tell no field anything. A search over every document
 * still scores it: leaving one document out of 199 saves nothing.
 */
function settledEverywhere(input: RunInput): (document: RunDocument) => Set<string> {
  const membersOf = branchMembersOf(input.concepts)
  const marked = new Map<string, string[]>()
  for (const {concept, marks} of input.records) {
    for (const doc of new Set(marks.map((mark) => mark.doc))) {
      marked.set(doc, [...(marked.get(doc) ?? []), concept])
    }
  }
  return ({id, fields}) => {
    const concepts = marked.get(id)
    if (!concepts) return new Set()
    const settled = fields.map((field) =>
      settledTerms(field.existing, fieldMarks(input.records, id, field.field)),
    )
    return new Set(
      concepts.filter((concept) =>
        fields.every(
          ({branchId}, i) =>
            settled[i].has(concept) || Boolean(branchId && !membersOf(branchId).has(concept)),
        ),
      ),
    )
  }
}

/** The branches a document's fields are filtered to, each once (#256). */
const branchesOf = (document: RunDocument): string[] => [
  ...new Set(document.fields.flatMap((f) => (f.branchId ? [f.branchId] : []))),
]

/** Each branch's members, worked out once per run (#256). */
function branchMembersOf(concepts: readonly RunConcept[]): (branchId: string) => Set<string> {
  const members = new Map<string, Set<string>>()
  return (branchId) => {
    if (!members.has(branchId)) members.set(branchId, branchMembers(concepts, branchId))
    return members.get(branchId) as Set<string>
  }
}

/**
 * The members in play of each branch a document's fields use: what each
 * branch's own shortlist ranks among (#275).
 */
function branchesInPlayOf(
  input: RunInput,
  inPlay: ReadonlySet<string>,
): (document: RunDocument) => Set<string>[] {
  const membersOf = branchMembersOf(input.concepts)
  const inPlayOf = new Map<string, Set<string>>()
  return (document) =>
    branchesOf(document).map((branchId) => {
      if (!inPlayOf.has(branchId)) {
        inPlayOf.set(branchId, new Set([...membersOf(branchId)].filter((c) => inPlay.has(c))))
      }
      return inPlayOf.get(branchId) as Set<string>
    })
}

/**
 * #### Plan Run
 * What a run will search, and what it costs at most. Spends nothing.
 */
export function planRun(input: RunInput): RunPlan {
  return {...planSearches(input), ...(input.blank ? {blank: input.blank} : {})}
}

function planSearches(input: RunInput): RunPlan {
  const candidates = candidatesOf(input)
  const ids = candidates.map((c) => c.id)
  const allDocuments = input.documents.map((d) => d.id)
  const fingerprints = new Map(input.documents.map((d) => [d.id, d.fingerprint]))
  // Searching a concept over every document takes a search per group of 199 (#281).
  const groups = forwardGroupCount(input.documents.length)
  const fullCost = ids.length * groups

  const known = knownRecords(input, candidates)
  const changes = runChanges(input, known, fingerprints)

  if (!input.calibration || input.recalibrate) {
    return {
      mode: 'full',
      calibrate: true,
      candidates: ids,
      staleConcepts: ids,
      staleDocuments: allDocuments,
      documentPath: null,
      estimate: fullCost,
      overCap: fullCost > input.cap,
      changes,
    }
  }

  const {staleConcepts, staleDocuments} = staleness(input, known, fingerprints)
  const stale = new Set(staleConcepts)
  const others = ids.filter((id) => !stale.has(id))
  const inPlay = new Set(others)
  const branchesInPlay = branchesInPlayOf(input, inPlay)

  const staleCost = staleConcepts.length * groups
  let documentPath: RunPlan['documentPath'] = null
  let documentCost = 0
  if (staleDocuments.length > 0 && others.length > 0) {
    // At worst, each document's shortlist, its existing tags, and its branches' own shortlists.
    const size = input.rules.shortlistSize
    const settledIn = settledEverywhere(input)
    const toCompare = (d: RunDocument) => {
      const settled = settledIn(d)
      return existingInPlay(d, inPlay).filter((concept) => !settled.has(concept))
    }
    const forwardAtMost = (d: RunDocument) =>
      size +
      toCompare(d).length +
      sum(branchesInPlay(d).map((branch) => Math.min(size, branch.size)))
    const atMost = sum(staleDocuments.map(forwardAtMost))
    // A search per concept shortlisted, and one more for every 199 documents past that (#281).
    const forwardCost = Math.min(
      others.length * forwardGroupCount(staleDocuments.length),
      Math.min(others.length, atMost) + Math.floor(atMost / FORWARD_GROUP_SIZE),
    )
    const shortlistCost = staleDocuments.every((d) => d.chunks.length > 0)
      ? sum(staleDocuments.map((d) => d.chunks.length)) + forwardCost
      : Infinity
    // Or every other candidate, narrowed to the stale documents, in groups of 199 (#282). It scores
    // every candidate where the shortlist samples, so it wins a tie.
    const narrowedCost = others.length * forwardGroupCount(staleDocuments.length)
    const [path, cost] =
      narrowedCost <= shortlistCost
        ? (['forward', narrowedCost] as const)
        : (['shortlist', shortlistCost] as const)
    // Otherwise every candidate is searched again: a full pass.
    if (staleCost + cost < fullCost) {
      documentPath = path
      documentCost = cost
    } else documentCost = Infinity
  }

  const estimate = staleCost + documentCost
  // D41: costing as much as a full pass, it is one, widened to every document. Those are the searches
  // a recalibration needs, so it recalibrates too (D95): holding the old one would leave the user to
  // pay for the same searches again. The stale documents stay first, for a run that stops partway.
  if (ids.length > 0 && estimate >= fullCost) {
    return {
      mode: 'full',
      calibrate: true,
      calibrationIncluded: true,
      candidates: ids,
      staleConcepts: ids,
      staleDocuments: staleDocuments.map((d) => d.id),
      documentPath: null,
      estimate: fullCost,
      overCap: fullCost > input.cap,
      changes,
    }
  }
  const changed = staleConcepts.length > 0 || staleDocuments.length > 0
  return {
    mode: changed ? 'incremental' : 'none',
    calibrate: false,
    candidates: ids,
    staleConcepts,
    staleDocuments: staleDocuments.map((d) => d.id),
    documentPath,
    estimate,
    overCap: estimate > input.cap,
    changes,
  }
}

/** Each candidate's record, found and its query fingerprinted once; `record` only if current. */
function knownRecords(input: RunInput, candidates: readonly RunConcept[]) {
  return candidates.map((concept) => {
    const record = input.records.find((r) => r.concept === concept.id) ?? null
    const fingerprint = conceptFingerprint(concept)
    const current = record !== null && isCurrentFor(record, fingerprint, input.scheme)
    return {concept, record: current ? record : null, previous: record, fingerprint}
  })
}

/**
 * What a refresh would score: the candidates with no record current for the
 * scheme, and the documents no current record keeps under their fingerprint.
 */
function staleness(
  input: RunInput,
  known: ReturnType<typeof knownRecords>,
  fingerprints: ReadonlyMap<string, string>,
): {staleConcepts: string[]; staleDocuments: RunDocument[]} {
  const scored = new Set<string>()
  const texts = scoredTexts(input)
  const staleConcepts: string[] = []
  for (const {concept, record} of known) {
    if (!record) {
      staleConcepts.push(concept.id)
      continue
    }
    for (const {doc, docFingerprint} of currentScores(record, input.scheme, fingerprints)) {
      if (texts.get(doc) === docFingerprint) scored.add(doc)
    }
  }
  return {staleConcepts, staleDocuments: input.documents.filter((d) => !scored.has(d.id))}
}

/** The candidates' records with scores for the scheme, whichever query they answer. */
function usableRecords(
  input: Pick<RunInput, 'records' | 'scheme'>,
  candidates: readonly RunConcept[],
) {
  return candidates.flatMap((concept) => {
    const record = input.records.find((r) => r.concept === concept.id)
    return record && record.self !== null && record.scoredFor.includes(input.scheme)
      ? [{concept, record}]
      : []
  })
}

/**
 * #### Scored Texts
 * The text each document's stored scores are of, by fingerprint: its text now,
 * where any concept scored it; otherwise the one scored most recently, by its
 * concepts' records, and by more of them on a tie.
 *
 * **Its text now can be one it went back to.** Scored against a shortlist
 * under an edit, it can hold an older text's scores from the other concepts,
 * its weakest, and undoing the edit would make those look current. So a text
 * scored from the document's own input since, which its entries date, is the
 * one its scores are of. New scores clear what they leave (`leftoverClear`);
 * this reads records written before they did.
 */
export function scoredTexts(
  input: Pick<RunInput, 'records' | 'scheme' | 'concepts' | 'documents' | 'rules'>,
): Map<string, string> {
  const candidates = input.concepts.filter((c) => isCandidate(input, c))
  // Each document's scored texts: when each was last scored, and by how many concepts. `own` is
  // when it was from its input, if it was: a record's date moves on as its other documents are scored.
  type Text = {at: string; own: string; count: number}
  const texts = new Map<string, Map<string, Text>>()
  for (const {record} of usableRecords(input, candidates)) {
    for (const entry of record.scores) {
      if (!entry.keptBy.includes(input.scheme) || !isScored(entry.raw)) continue
      const of = texts.get(entry.doc) ?? new Map<string, Text>()
      const seen = of.get(entry.docFingerprint) ?? {at: '', own: '', count: 0}
      const at = entry.at ?? record.scoredAt ?? ''
      const own = entry.at ?? ''
      of.set(entry.docFingerprint, {
        at: seen.at > at ? seen.at : at,
        own: seen.own > own ? seen.own : own,
        count: seen.count + 1,
      })
      texts.set(entry.doc, of)
    }
  }
  const scored = new Map<string, string>()
  for (const {id, fingerprint} of input.documents) {
    const of = texts.get(id)
    if (!of) continue
    const current = of.get(fingerprint)
    const since = [...of].some(([text, {own}]) => text !== fingerprint && own > (current?.at ?? ''))
    const [latest] = [...of].sort(([, a], [, b]) =>
      a.at === b.at ? b.count - a.count : a.at < b.at ? 1 : -1,
    )
    scored.set(id, current && !since ? fingerprint : latest[0])
  }
  return scored
}

/**
 * #### With Last Scores
 * The run's records read as though nothing had been edited since they were
 * written (D94): each document keeps the scores of the text it was last scored
 * under, and each concept those of its last query. In memory only: the
 * records themselves still say what's stale, which is what `planRun` reads.
 *
 * - **A document's scores all come from one text** ({@link scoredTexts}).
 * - **A concept the scheme has never searched** has none to keep, whatever
 *   another scheme scored (#251).
 */
function withLastScores(input: RunInput, candidates: readonly RunConcept[]): ConceptRecord[] {
  const usable = usableRecords(input, candidates)
  const now = new Map(input.documents.map((d) => [d.id, d.fingerprint]))
  const lastText = scoredTexts(input)

  const standing = new Map(
    usable.map(({concept, record}) => [
      record.concept,
      {
        ...record,
        queryFingerprint: conceptFingerprint(concept),
        scores: record.scores.flatMap((entry) =>
          lastText.get(entry.doc) === entry.docFingerprint
            ? [{...entry, docFingerprint: now.get(entry.doc) as string}]
            : [],
        ),
      },
    ]),
  )
  return input.records.map((record) => standing.get(record.concept) ?? record)
}

/**
 * #### Stored Outcome
 * What's stored, to select and stage from with no search (#288, D94): the
 * outcome a rebuild from the records alone assembles, while a refresh is
 * pending. **An edited document or concept keeps its last scores**
 * ({@link withLastScores}): most edits are small, and whether they warrant a
 * refresh is the user's to decide. **A new one has none, so it's left out**
 * until a refresh scores it. A new concept isn't listed as skipped, since
 * nothing says it isn't embedded; a new document's type stays. It writes
 * nothing.
 *
 * @returns `null` before a first run, with no calibration to anchor on
 */
export function storedOutcome(input: RunInput & {now: string}): RunOutcome | null {
  if (!input.calibration) return null
  const candidates = candidatesOf(input)
  const fingerprints = new Map(input.documents.map((d) => [d.id, d.fingerprint]))
  const last = {...input, records: withLastScores(input, candidates)}
  const known = knownRecords(last, candidates)
  const {staleConcepts, staleDocuments} = staleness(last, known, fingerprints)
  const unscored = new Set(staleDocuments.map((d) => d.id))
  const current = {...last, documents: input.documents.filter((d) => !unscored.has(d.id))}
  const plan: RunPlan = {
    mode: 'incremental',
    calibrate: false,
    candidates: candidates.map((c) => c.id),
    staleConcepts,
    staleDocuments: [],
    documentPath: null,
    estimate: 0,
    overCap: false,
    changes: runChanges(current, known, fingerprints),
  }
  const outcome = assembleRun(current, plan, {forward: new Map()})
  const waiting = new Set(staleConcepts)
  return {
    ...outcome,
    // Every document's, those left out too: Tagged drafts draws a draft from its type (D93).
    types: new Map(input.documents.map((d) => [d.id, d.type])),
    skipped: outcome.skipped.filter((c) => !waiting.has(c)),
  }
}

/** What changed since the records were written: see {@link RunChanges}. */
function runChanges(
  input: RunInput,
  known: readonly {concept: RunConcept; previous: ConceptRecord | null; fingerprint: string}[],
  fingerprints: ReadonlyMap<string, string>,
): RunChanges {
  const concepts: RunChanges['concepts'] = {added: [], edited: []}
  for (const {concept, previous, fingerprint} of known) {
    if (previous === null || previous.queryFingerprint === null) concepts.added.push(concept.id)
    else if (previous.queryFingerprint !== fingerprint) concepts.edited.push(concept.id)
    else if (!previous.scoredFor.includes(input.scheme)) concepts.added.push(concept.id)
  }

  // Every document a record keeps for this scheme, and those kept under their current fingerprint.
  const seen = new Set<string>()
  const current = new Set<string>()
  const texts = scoredTexts(input)
  for (const record of input.records) {
    for (const entry of record.scores) {
      if (!entry.keptBy.includes(input.scheme)) continue
      seen.add(entry.doc)
      if (
        fingerprints.get(entry.doc) === entry.docFingerprint &&
        texts.get(entry.doc) === entry.docFingerprint
      ) {
        current.add(entry.doc)
      }
    }
  }
  const ref = (d: RunDocument): DocumentRef => ({id: d.id, type: d.type})
  return {
    concepts,
    documents: {
      added: input.documents.filter((d) => !seen.has(d.id)).map(ref),
      edited: input.documents.filter((d) => seen.has(d.id) && !current.has(d.id)).map(ref),
    },
  }
}

/**
 * #### Costs Nothing
 * Whether a plan can be assembled from stored scores alone: nothing to search,
 * and no calibration to make. Such a plan is rebuilt without a click, when the
 * panel opens and when its selection changes (D30). A full pass with no
 * candidates searches nothing too, but has nothing to calibrate from.
 */
export function costsNothing(plan: RunPlan): boolean {
  return plan.estimate === 0 && !plan.calibrate
}

const conceptText = (input: RunInput) =>
  new Map(input.concepts.map((c) => [c.id, conceptQueryText(c)]))

/**
 * One round of a run's first searches (#283): a group of 199 from each concept
 * searched, and the documents the round finishes.
 */
export type SearchRound = {
  /** In the plan's order: the stale concepts' groups, then the narrowed path's. */
  requests: ForwardRequest[]
  /**
   * The documents every concept the run searches for them has scored once the
   * round is done, so their best 12 are exact and their scores can be saved.
   * On the shortlist path, the stale documents aren't among them: their
   * shortlists are searched after the rounds.
   */
  documents: string[]
}

/**
 * #### Search Rounds
 * The forward searches a run sends first, round by round (#283): group 1 of
 * every concept searched, then group 2, and so on, each group of 199 (#281).
 * What's searched is unchanged: the stale concepts over every document, which
 * on a full pass is every candidate; and on the narrowed path, every other
 * candidate over the stale documents (#282). Only the order is.
 *
 * Sent concept by concept, no document's scores were whole until the last
 * concept's last group, so a stopped run had nothing it could keep. Sent round
 * by round, each finished round's documents are.
 *
 * **The stale concepts' scope puts the stale documents first,** so on the
 * narrowed path round k's groups cover the same stale documents for every
 * concept. Narrowing changes no score (D20, D62), and every group is still 199
 * or fewer (D64).
 */
export function searchRounds(input: RunInput, plan: RunPlan): SearchRound[] {
  const text = conceptText(input)
  const stale = new Set(plan.staleDocuments)
  const everyDocument = [
    ...input.documents.filter((d) => stale.has(d.id)),
    ...input.documents.filter((d) => !stale.has(d.id)),
  ].map((d) => d.id)
  const everyGroups = plan.staleConcepts.length > 0 ? forwardGroups(everyDocument) : []
  const narrowed = plan.documentPath === 'forward' ? conceptsInPlay(plan) : []
  const narrowedGroups = narrowed.length > 0 ? forwardGroups(plan.staleDocuments) : []
  const request = (concept: string, group: string[]): ForwardRequest => ({
    concept,
    text: text.get(concept) ?? '',
    scope: {ids: group},
  })
  const rounds: SearchRound[] = []
  for (let k = 0; k < Math.max(everyGroups.length, narrowedGroups.length); k++) {
    const every = everyGroups[k]
    const narrow = narrowedGroups[k]
    const requests = [
      ...(every ? plan.staleConcepts.map((concept) => request(concept, every)) : []),
      ...(narrow ? narrowed.map((concept) => request(concept, narrow)) : []),
    ]
    // With stale documents first, a stale concept's group k holds the narrowed path's group k.
    const covered = every ?? narrow
    const documents =
      plan.documentPath === 'shortlist' ? covered.filter((id) => !stale.has(id)) : [...covered]
    rounds.push({requests, documents})
  }
  return rounds
}

/**
 * #### First Searches
 * The forward searches a run sends first, in order: its {@link searchRounds},
 * one after another. On the shortlist path, stale documents scored from their
 * own text follow (`chunkSearches`, `shortlistSearches`).
 */
export function firstSearches(input: RunInput, plan: RunPlan): ForwardRequest[] {
  return searchRounds(input, plan).flatMap((round) => round.requests)
}

/**
 * #### Concepts In Play
 * The candidates a stale document is scored against: every one but the stale
 * concepts, which are already searched over every document.
 */
export function conceptsInPlay(plan: RunPlan): string[] {
  const stale = new Set(plan.staleConcepts)
  return plan.candidates.filter((c) => !stale.has(c))
}

/** #### Chunk Searches: on the shortlist path, each stale document's chunks, one search each. */
export function chunkSearches(input: RunInput, plan: RunPlan): {document: string; text: string}[] {
  if (plan.documentPath !== 'shortlist') return []
  const stale = new Set(plan.staleDocuments)
  return input.documents
    .filter((d) => stale.has(d.id))
    .flatMap((d) => d.chunks.map((text) => ({document: d.id, text})))
}

/**
 * #### Shortlist Searches
 * On the shortlist path, the forward searches the chunks' answers call for:
 * each stale document's shortlist and its existing tags, grouped by concept,
 * so one search serves every document that shortlisted the concept.
 *
 * @param chunkResults - each stale document's chunk searches' answers
 */
export function shortlistSearches(
  input: RunInput,
  plan: RunPlan,
  chunkResults: ReadonlyMap<string, readonly (readonly ChunkScore[])[]>,
): ForwardRequest[] {
  if (plan.documentPath !== 'shortlist') return []
  const inPlay = new Set(conceptsInPlay(plan))
  const branchesInPlay = branchesInPlayOf(input, inPlay)
  const staleDocuments = new Set(plan.staleDocuments)
  const settledIn = settledEverywhere(input)
  const byConcept = new Map<string, string[]>()
  for (const document of input.documents.filter((d) => staleDocuments.has(d.id))) {
    const settled = settledIn(document)
    // Out of the ranking, so what's settled takes no place from another (#306).
    const chunks = (chunkResults.get(document.id) ?? []).map((scores) =>
      settled.size > 0 ? scores.filter(({concept}) => !settled.has(concept)) : scores,
    )
    const size = input.rules.shortlistSize
    // The scheme's shortlist, then each branch's own from the same ranking (#275).
    const shortlist = new Set(shortlistConcepts(chunks, size).filter((c) => inPlay.has(c)))
    for (const branch of branchesInPlay(document)) {
      for (const concept of shortlistConcepts(chunks, size, branch)) shortlist.add(concept)
    }
    const existing = existingInPlay(document, inPlay).filter((concept) => !settled.has(concept))
    const forward = forwardConcepts([...shortlist], existing, inPlay)
    for (const concept of forward) {
      const docs = byConcept.get(concept)
      if (docs) docs.push(document.id)
      else byConcept.set(concept, [document.id])
    }
  }
  const text = conceptText(input)
  return [...byConcept].flatMap(([concept, ids]) =>
    forwardGroups(ids).map((group) => ({
      concept,
      text: text.get(concept) ?? '',
      scope: {ids: group},
    })),
  )
}

export type RunResults = {
  /** Every forward search's answer, merged by concept. */
  forward: ReadonlyMap<string, ForwardScores>
}

/** Each document's fields' plans, by document and field: a run's tags under one set of choices. */
export type RunSelection = Map<string, Map<string, FieldPlan>>

/** What selection needs for one field of one document (#260). */
export type FieldInput = {
  /**
   * The candidates' anchored scores for the document, as its records keep
   * them: its best {@link RETAINED_PER_DOCUMENT}, its best as many within each
   * branch its fields use (#275) and its existing tags, in the scheme's order,
   * narrowed to the field's branch when it has one (#256).
   */
  candidates: Candidate[]
  /** The field as it stands, with its marks and limit. */
  state: FieldState
}

/** Each document's fields' inputs, by document and field. */
export type RunFields = Map<string, Map<string, FieldInput>>

/** A field by identity: its document type and name. */
export type FieldRef = {documentType: string; field: string}

/**
 * #### Narrow Outcome
 * A finished run's outcome with its fields kept to the chosen ones (#253,
 * D41), so a selection from it covers only them. A run covers every field
 * AutoTag can tag; what's chosen decides only what's staged. A document left
 * with no chosen field is dropped. What the run measured, and the records it
 * writes, stay as they were: they describe the whole run.
 */
export function narrowOutcome(outcome: RunOutcome, fields: readonly FieldRef[]): RunOutcome {
  const {types} = outcome
  const chosen = new Set(fields.map((f) => `${f.documentType}\u0000${f.field}`))
  const narrowed: RunFields = new Map()
  for (const [document, inputs] of outcome.fields) {
    const type = types.get(document)
    const kept = new Map([...inputs].filter(([field]) => chosen.has(`${type}\u0000${field}`)))
    if (kept.size > 0) narrowed.set(document, kept)
  }
  return {...outcome, fields: narrowed}
}

/**
 * #### Select Run
 * Every field a run holds, selected under one set of rules and choices (#260):
 * on demand, each time the panel's controls change, from the scores the run
 * assembled. Nothing is searched.
 *
 * @param outcome - a run's outcome, or one narrowed to the fields chosen
 * @param rules - the rules to select with, thresholds included: the panel's
 *   settings as rules (`settingsRules` in `./settings`), or the scheme's rules
 *   under the run's calibration (`withCalibration`)
 * @param options - defaults to re-evaluating, with every field
 * @throws Error when the rules have problems ({@link selectionRulesProblems}),
 *   whether or not there is anything to select
 */
export function selectRun(
  outcome: Pick<RunOutcome, 'fields' | 'context'>,
  rules: Readonly<SelectionRules>,
  options: Readonly<SelectionOptions> = DEFAULT_SELECTION_OPTIONS,
): RunSelection {
  const problems = selectionRulesProblems(rules)
  if (problems.length > 0) {
    throw new Error(
      `[autoTag] the selection rules have problems: ${problems.map((p) => JSON.stringify(p)).join(', ')}`,
    )
  }
  return new Map(
    [...outcome.fields].map(([document, inputs]) => [
      document,
      new Map(
        [...inputs].map(([field, {candidates, state}]) => [
          field,
          planField(candidates, outcome.context, state, rules, options),
        ]),
      ),
    ]),
  )
}

export type RunOutcome = {
  /** The calibration the run tagged with: new on a full pass, held otherwise. */
  calibration: Calibration
  /**
   * On a recalibration, the share of this pass's pairs at or above the held
   * minimums: how far the held calibration had drifted (D12). `null`
   * otherwise.
   */
  drift: number[] | null
  /**
   * The share of all pairs each minimum catches now, from the scores this run
   * holds (D37): the drift, free, whether or not it recalibrated.
   */
  currentShares: CurrentShares
  /** What selection needs, for every field the run covered ({@link selectRun}). */
  fields: RunFields
  /** What selection needs beyond the scores: each concept's broader concepts. */
  context: SelectionContext
  /** Each document's type, by published id, for narrowing and counting by field (#262). */
  types: Map<string, string>
  /**
   * Each document's dates, by published id, where its read had them (#297):
   * what the Staging Preview orders its rows by.
   */
  dates: Map<string, DocumentDates>
  /**
   * Each document's best match on the anchored scale, across every candidate
   * the run scored, by published id (#264): what precision levels set the
   * thresholds from. A document with no score isn't listed.
   */
  best: Map<string, number>
  /**
   * The floors the thresholds may not go below (#266): measured from every
   * pair on a full pass, which writes them; held, as read, otherwise. `null`
   * when none have been measured, and the held calibration's minimums stand
   * in (`thresholdsFor`).
   */
  floors: Floors | null
  /**
   * The matching settings and thresholds last staged under, as read (#267):
   * the panel opens on them, and at their level the thresholds are held
   * (`thresholdsFor`).
   */
  held: HeldMatching | null
  /**
   * Whether Sanity's embedding model changed (#276, D3): the change this run
   * saw in its self-matches, which it writes, or else the one held, as read.
   * `null` when there's none, and after a calibration, which answers one.
   */
  modelShift: HeldModelShift | null
  /** The record writes, for `useWriteRecords`. Empty when nothing was searched. */
  mutations: RecordMutation[]
  /** Candidates left out for lack of a self-match, as a concept not yet embedded is. */
  skipped: string[]
  /**
   * Existing tags the run couldn't weigh (#254): candidates with no current
   * score for their document, such as a tag added by hand since the last run
   * that searched it. Selection keeps them as they are. Updating the matches
   * would weigh them; a concept no run would score isn't listed.
   */
  unweighed: {document: string; field: string; concept: string}[]
  /**
   * Documents in scope the run has no score for, from any candidate (#280), in
   * the order read: not embedded yet, or past every search's nearest 200. They
   * get no tags, and the next run that searches scores them again.
   */
  unscored: string[]
}

/**
 * #### Assemble Run
 * A run's outcome, from its plan and its searches' answers: the scores
 * assembled once, and what every field needs to be selected on demand
 * ({@link selectRun}).
 *
 * @throws Error when the plan didn't calibrate and there's no calibration to
 *   hold, which `planRun` never plans
 */
export function assembleRun(
  input: RunInput & {now: string},
  plan: RunPlan,
  results: RunResults,
): RunOutcome {
  const {searched, seen, measured, pools: _pools, ...assembled} = assemble(input, plan, results)

  // The records: each searched concept's scores over the documents in scope it was searched for,
  // set whole, each marked kept by this scheme or not. Other schemes' entries stay (#251).
  const mutations: RecordMutation[] = searched.flatMap(({record}) => scoresWrite(record))
  if (plan.calibrate) {
    mutations.push(...calibrationWrite(input.scheme, assembled.calibration, input.now, measured))
  } else if (measured) {
    mutations.push(...floorsWrite(input.scheme, measured, input.now))
  }
  if (seen) mutations.push(...modelShiftWrite(input.scheme, seen, input.now))
  if (plan.documentPath === 'shortlist') mutations.push(...leftoverClears(input, searched))

  return {
    ...assembled,
    floors: measured ?? input.floors,
    modelShift: plan.calibrate ? null : seen ? {...seen, at: input.now} : input.modelShift,
    mutations,
  }
}

/**
 * #### Assemble Document
 * One document's outcome when it's scored on its own, from its input (D96):
 * a run's, with its candidates' scores beside it, and writes that touch only
 * the document's own entries (`scoreWrite`).
 *
 * **When its self-matches show the embedding model has changed, it saves that
 * and no scores** (#276). A run saves both, since it sets each concept's new
 * self-match with them; an entry alone would sit beside the old one, on no
 * common scale.
 *
 * @param input - the document alone in `documents`
 * @param plan - on the shortlist path, not calibrating
 */
export function assembleDocument(
  input: RunInput & {now: string},
  plan: RunPlan,
  results: RunResults,
): Pick<RunOutcome, 'fields' | 'best' | 'modelShift' | 'mutations'> & {pool: Candidate[]} {
  const {searched, seen, fields, best, pools} = assemble(input, plan, results)
  return {
    fields,
    best,
    pool: input.documents.flatMap((d) => pools.get(d.id) ?? []),
    modelShift: seen ? {...seen, at: input.now} : input.modelShift,
    mutations: seen
      ? modelShiftWrite(input.scheme, seen, input.now)
      : [
          ...searched.flatMap(({record, documents}) =>
            documents.flatMap((doc) => scoreWrite(record, doc, input.now)),
          ),
          ...leftoverClears(input, searched),
        ],
  }
}

/** What the documents just scored leave of an older text, in the records of concepts not searched for them. */
function leftoverClears(input: RunInput, searched: readonly Searched[]): RecordMutation[] {
  const fingerprints = new Map(input.documents.map((d) => [d.id, d.fingerprint]))
  const scored = new Set(searched.flatMap((s) => s.documents))
  const scoredBy = new Map(searched.map((s) => [s.concept.id, new Set(s.documents)]))
  return input.records.flatMap((record) =>
    leftoverClear(
      record,
      record.scores.filter(
        (entry) =>
          scored.has(entry.doc) &&
          entry.docFingerprint !== fingerprints.get(entry.doc) &&
          entry.keptBy.includes(input.scheme) &&
          !scoredBy.get(record.concept)?.has(entry.doc),
      ),
      input.scheme,
    ),
  )
}

/**
 * #### Unmatched Run Error
 * A run that calibrates found nothing to calibrate from (#287): none of the
 * scheme's concepts matched its own text, or no document in scope was matched.
 * Either is what a first run sees before Sanity has embedded the documents in
 * question; its message says so, for the panel to show.
 */
export class UnmatchedRunError extends Error {
  constructor(readonly reason: 'concepts' | 'documents') {
    super(
      reason === 'concepts'
        ? 'None of the scheme’s concepts matched its own text, so AutoTag can’t calibrate. Their documents may not be in the embeddings index yet: wait for embeddings, then find matches again.'
        : 'No document in scope was matched, so AutoTag can’t calibrate. Their types may be left out of the dataset’s embeddings projection, or the documents not embedded yet: check the projection, or wait for embeddings, then find matches again.',
    )
    this.name = 'UnmatchedRunError'
  }
}

/** A concept a run searched: its record as the run leaves it, and the documents it scored. */
type Searched = {concept: RunConcept; record: ConceptRecord; documents: string[]}

/** What `assembleRun` and `roundsWrite` share: the outcome, before its writes. */
type Assembled = Omit<RunOutcome, 'floors' | 'modelShift' | 'mutations'> & {
  searched: Searched[]
  /** The model change the run's self-matches show, when it didn't calibrate (#276). */
  seen: ModelShift | null
  /** The floors a full pass measured (#266), or `null`. */
  measured: Floors | null
  /** Every score the run has, by document. */
  pools: Map<string, Candidate[]>
}

/** A run's scores assembled, with each searched concept's record as the run leaves it. */
function assemble(input: RunInput & {now: string}, plan: RunPlan, results: RunResults): Assembled {
  const candidates = candidatesOf(input)
  const stale = new Set(plan.staleConcepts)
  const fingerprints = new Map(input.documents.map((d) => [d.id, d.fingerprint]))

  // Each candidate's self-match, fresh where searched; candidates without one are skipped.
  const selves = new Map<string, number>()
  const skipped: string[] = []
  for (const concept of candidates) {
    // A self-match of 0 is none (#280): the concept's own document isn't embedded yet.
    const searched = results.forward.get(concept.id)?.self
    const self = isScored(searched)
      ? searched
      : stale.has(concept.id)
        ? null
        : (currentRecord(input, concept)?.self ?? null)
    if (isScored(self)) selves.set(concept.id, self)
    else skipped.push(concept.id)
  }
  const scored = candidates.filter((c) => selves.has(c.id))

  // The model check (#276, D3): each concept searched whose text is unchanged since its record was
  // scored, its fresh self-match against the record's, whichever scheme's run wrote it. Free: every
  // forward search answers it. A calibration answers a change, so one never sets it.
  const compared = candidates.flatMap((concept) => {
    const fresh = results.forward.get(concept.id)?.self
    const record = input.records.find((r) => r.concept === concept.id)
    const unchanged = record?.queryFingerprint === conceptFingerprint(concept)
    const held = record?.self
    return isScored(fresh) && isScored(held) && unchanged ? [{fresh, held}] : []
  })
  const seen = plan.calibrate ? null : modelShift(compared)

  // Each concept's stored scores of its documents' text now, by document. Indexed once: every
  // document asks every concept, and looking through a list each time held the browser for seconds
  // over 5,000 documents (D122).
  const stored = new Map(
    candidates
      .filter((concept) => !stale.has(concept.id))
      .map((concept) => [
        concept.id,
        new Map(
          (currentRecord(input, concept)?.scores ?? []).flatMap((e) =>
            e.docFingerprint === fingerprints.get(e.doc) && isScored(e.raw) ? [[e.doc, e.raw]] : [],
          ),
        ),
      ]),
  )
  // A pair's raw score: fresh if searched, else stored if both sides are unchanged. A score of 0
  // is none, fresh or stored (#280): past a search's nearest 200, or not yet embedded.
  const rawScore = (concept: RunConcept, doc: string): number | null => {
    const fresh = results.forward.get(concept.id)?.scores.get(doc)
    return isScored(fresh) ? fresh : (stored.get(concept.id)?.get(doc) ?? null)
  }

  let calibration: Calibration
  let drift: number[] | null = null
  if (plan.calibrate) {
    // Nothing to calibrate from: say why, rather than `calibrate`'s developer's message (#287).
    if (scored.length === 0) throw new UnmatchedRunError('concepts')
    const matrix: ScoreMatrix = {
      docs: input.documents.map((d) => ({id: d.id})),
      concepts: scored.map((concept) => ({
        id: concept.id,
        broader: concept.broader,
        self: selves.get(concept.id) as number,
        scores: Object.fromEntries(results.forward.get(concept.id)?.scores ?? []),
      })),
    }
    const anyScore = matrix.concepts.some((concept) =>
      matrix.docs.some((doc) => isScored(concept.scores[doc.id])),
    )
    if (!anyScore) throw new UnmatchedRunError('documents')
    calibration = calibrate(matrix)
    if (input.calibration) {
      drift = pairShares(matrix, input.calibration.floor, input.calibration.mins)
    }
  } else if (input.calibration) {
    calibration = input.calibration
  } else {
    throw new Error('[autoTag] a run that does not calibrate needs a held calibration')
  }
  // A concept whose self-match isn't above the floor can't be anchored.
  const anchorable = scored.filter((c) => (selves.get(c.id) as number) > calibration.floor)
  for (const concept of scored) if (!anchorable.includes(concept)) skipped.push(concept.id)

  const broaderOf = new Map(input.concepts.map((c) => [c.id, c.broader]))
  // A branch-filtered field takes only its branch's terms, for its matches and its minimum (#256).
  const membersOf = branchMembersOf(input.concepts)

  // Each document's candidates and fields, once: selection runs over them on demand. `pools` holds
  // every score the run has, for the shares; each field, only what the records keep (#260).
  const pools = new Map<string, Candidate[]>()
  const fields: RunFields = new Map()
  const best = new Map<string, number>()
  // What each document's records keep: its best concepts, its best within each branch its fields
  // use (#275), and its existing tags, so that selecting from stored scores weighs them the same
  // as here (#254).
  const retained = new Map<string, Set<string>>()
  const unweighed: RunOutcome['unweighed'] = []
  const canScore = new Set(anchorable.map((c) => c.id))
  for (const document of input.documents) {
    const pool: Candidate[] = anchorable.flatMap((concept) => {
      const raw = rawScore(concept, document.id)
      return raw === null
        ? []
        : [
            {
              concept: concept.id,
              score: anchored(raw, selves.get(concept.id) as number, calibration.floor),
            },
          ]
    })
    const ranked = [...pool].sort((a, b) => b.score - a.score)
    const scored = new Set(pool.map((c) => c.concept))
    const keep = new Set(ranked.slice(0, RETAINED_PER_DOCUMENT).map((c) => c.concept))
    for (const branchId of branchesOf(document)) {
      const branch = membersOf(branchId)
      const inBranch = ranked.filter((c) => branch.has(c.concept))
      for (const c of inBranch.slice(0, RETAINED_PER_DOCUMENT)) keep.add(c.concept)
    }
    const marksOf = new Map(
      document.fields.map(({field}) => [field, fieldMarks(input.records, document.id, field)]),
    )
    for (const field of document.fields) {
      for (const concept of field.existing) {
        if (scored.has(concept)) keep.add(concept)
        // A pinned one stays whatever it would score (#306).
        else if (canScore.has(concept) && !marksOf.get(field.field)?.pinned.has(concept))
          unweighed.push({document: document.id, field: field.field, concept})
      }
    }
    retained.set(document.id, keep)
    pools.set(document.id, pool)
    if (ranked.length > 0) best.set(document.id, ranked[0].score)
    // Selected from what the records keep, a run picks what a rebuild from them would (#260).
    const candidates = pool.filter((c) => keep.has(c.concept))
    fields.set(
      document.id,
      new Map(
        document.fields.map((field): [string, FieldInput] => {
          const marks = marksOf.get(field.field)
          const state: FieldState = {
            existing: field.existing,
            pinned: marks?.pinned,
            blocked: marks?.blocked,
            limit: field.limit,
          }
          const branch = field.branchId ? membersOf(field.branchId) : null
          return [
            field.field,
            {
              candidates: branch ? candidates.filter((c) => branch.has(c.concept)) : candidates,
              state,
            },
          ]
        }),
      ),
    )
  }

  const currentShares = sharesOfPairs(input.documents, pools, anchorable.length, calibration.mins)
  const unscored = input.documents
    .filter((d) => (pools.get(d.id) ?? []).length === 0)
    .map((d) => d.id)

  // Only a full pass scores every pair, so only one measures the floors, on the run's own scale.
  const measured =
    plan.mode === 'full'
      ? measureFloors([...pools.values()].flatMap((pool) => pool.map((c) => c.score)))
      : null

  // Each searched concept's record as the run leaves it: its scores over the documents in scope it
  // was searched for, each marked kept by this scheme or not. Other schemes' entries stay (#251).
  const searched: Searched[] = []
  for (const concept of anchorable) {
    const fresh = results.forward.get(concept.id)
    if (!fresh) continue
    const documents = [...fresh.scores.keys()].filter(
      (doc) => fingerprints.has(doc) && isScored(fresh.scores.get(doc)),
    )
    const previous = input.records.find((r) => r.concept === concept.id)
    const record = withScores(previous ?? emptyConceptRecord(concept.id), {
      scheme: input.scheme,
      queryFingerprint: conceptFingerprint(concept),
      self: selves.get(concept.id) as number,
      scoredAt: input.now,
      scores: documents.map((doc) => ({
        doc,
        raw: fresh.scores.get(doc) as number,
        docFingerprint: fingerprints.get(doc) as string,
        kept: retained.get(doc)?.has(concept.id) ?? false,
      })),
    })
    searched.push({concept, record, documents})
  }

  return {
    calibration,
    drift,
    currentShares,
    fields,
    context: {broaderOf},
    types: new Map(input.documents.map((d) => [d.id, d.type])),
    dates: datesOf(input.documents),
    best,
    held: input.held,
    skipped,
    unweighed,
    unscored,
    searched,
    seen,
    measured,
    pools,
  }
}

/**
 * Which searched concepts a save may write before the run completes (#283).
 * A record answers one query, and once it's current for the scheme, a
 * document it doesn't keep counts as scored by it, unless no current record
 * keeps that document either: then the document is stale, and the next run
 * scores it again.
 *
 * - **A concept whose record is current for the scheme** may: what it holds
 *   for the documents of unfinished rounds stays true.
 * - **A concept whose text changed** may not (Andy, 2026-12-18): its new scores
 *   can't sit beside the old ones, which answer another query.
 * - **Any other concept** (new to the scheme, or a shared one it hasn't
 *   scored) may only when no record current for the scheme keeps a document
 *   in scope: a first pass, in practice, where the documents of unfinished
 *   rounds stay stale. Otherwise, marked current part-way, it would leave
 *   them without its score for good.
 *
 * One that may not is searched again by the next run, one search per 199
 * documents.
 */
function savablePartway(input: RunInput): (concept: RunConcept) => boolean {
  const fingerprints = new Map(input.documents.map((d) => [d.id, d.fingerprint]))
  const anyKept = candidatesOf(input).some((concept) => {
    const record = currentRecord(input, concept)
    return record !== null && currentScores(record, input.scheme, fingerprints).length > 0
  })
  return (concept) => {
    const record = input.records.find((r) => r.concept === concept.id)
    const fingerprint = conceptFingerprint(concept)
    if (record && record.queryFingerprint !== null && record.queryFingerprint !== fingerprint) {
      return false
    }
    if (record && isCurrentFor(record, fingerprint, input.scheme)) return true
    return !anyKept
  }
}

/**
 * What one save writes (#284), in the order it's sent: its documents'
 * requests, then the scheme record's.
 */
export type RoundsSave = {
  /**
   * The concept records' writes, in requests by document (#284): each request
   * holds every savable concept's entries for its documents, so a save that
   * lands only partway leaves each document whole or untouched. Batched by
   * record, a document could keep some concepts' new scores and not others',
   * count as scored, and miss the rest for good.
   */
  documents: RecordMutation[][]
  /** The scheme record's: a first pass's calibration, or a model change seen. Sent last. */
  scheme: RecordMutation[]
  /** How many of the run's searches this save keeps the scores of (#284). */
  searches: number
}

const NOTHING_TO_SAVE: RoundsSave = {documents: [], scheme: [], searches: 0}

/**
 * How many searches a run sends between saves (#284): it saves at the end of
 * the first round after this many, about a minute at 0.27 s a search (D64). A
 * closed tab loses at most that, and the round it was in. A run that spends
 * fewer writes once, when it completes, as before.
 */
export const SAVE_EVERY_SEARCHES = 200

/** A `scores[_key==...]` unset path's bytes, with its quotes and comma. */
const UNSET_BYTES = JSON.stringify(`scores[_key=="${'0'.repeat(14)}"]`).length + 1

/**
 * #### Rounds Write
 * What a save writes while a run goes on (#283, #284): the record writes for
 * the rounds finished since the last save that landed, so a run stopped by a
 * cancel, a failure or a closed tab keeps what it finished. A finished round's
 * documents have been scored by every concept the run searches for them, so
 * their best 12 are exact. The next run finds the documents of unfinished
 * rounds stale, and scores just them (#282).
 *
 * - **Each savable concept's entries for the newly finished documents are
 *   appended** (`scoresAppend`), not its whole `scores` set again: at every
 *   save, that would rewrite everything saved before.
 * - **In requests by document, each under `budget`** (#284): see
 *   {@link RoundsSave}.
 * - **After a failed save** (`retry`), every document appended is unset first,
 *   not only those the records held when the run read them: part of the failed
 *   save may have landed, and no document may be held twice.
 * - **Which concepts are savable:** see `savablePartway`. A concept whose text
 *   changed waits for the write at completion.
 * - **A first pass writes a calibration from every finished round:** a
 *   sample of the documents, stable as D37 found samples, held like any
 *   calibration. Written at each save, since a closed tab gets no last word.
 *   No floors: they're measured when a full pass completes (D50).
 * - **A recalibration holds the old calibration until it completes,** ranks
 *   by it, and writes the model change its self-matches show, as any run that
 *   doesn't calibrate does (#276). A partial recalibration would answer a
 *   model change while the documents of unfinished rounds keep scores from
 *   the old model, and the next run would find nothing to search.
 * - **The shortlist path writes nothing:** a stale document there is finished
 *   only once its shortlist is searched, after the rounds.
 *
 * The run's write at completion (`assembleRun`) sets each record whole, back
 * in document order. A run that saved as it went saves its last rounds first,
 * so every record is complete before that write starts (#284).
 *
 * @param rounds - how many of the plan's {@link searchRounds} the last save
 *   that landed covered, how many are finished now, and whether a save since
 *   failed
 */
export function roundsWrite(
  input: RunInput & {now: string},
  plan: RunPlan,
  results: RunResults,
  rounds: {saved: number; finished: number; retry?: boolean},
  budget: number = RECORD_BATCH_BYTES,
): RoundsSave {
  const all = searchRounds(input, plan)
  const newRounds = all.slice(rounds.saved, rounds.finished)
  const fresh = newRounds.flatMap((r) => r.documents)
  if (fresh.length === 0) return NOTHING_TO_SAVE
  const finished = new Set(all.slice(0, rounds.finished).flatMap((r) => r.documents))
  const firstPass = plan.calibrate && input.calibration === null
  const partial = plan.calibrate && !firstPass ? {...plan, calibrate: false} : plan
  // Assembled over the finished documents alone: they're whole, and the calibration is theirs.
  const {searched, calibration, seen} = assemble(
    {...input, documents: input.documents.filter((d) => finished.has(d.id))},
    partial,
    results,
  )

  // Each savable concept: its record as the run leaves it, the new documents it scored, and
  // which of them to unset first.
  const savable = savablePartway(input)
  const isFresh = new Set(fresh)
  const writing = searched.flatMap(({concept, record, documents}) => {
    if (!savable(concept)) return []
    const scored = new Set(documents.filter((doc) => isFresh.has(doc)))
    if (scored.size === 0) return []
    const previous = input.records.find((r) => r.concept === concept.id)
    const held = new Set(previous?.scores.map((entry) => entry.doc))
    const entries = new Map(record.scores.map((entry) => [entry.doc, entry]))
    return [
      {concept, record, scored, entries, replaces: (doc: string) => rounds.retry || held.has(doc)},
    ]
  })
  if (writing.length === 0) return NOTHING_TO_SAVE

  // Documents packed into requests under the budget, each with every concept's entries for it.
  // Every concept's header is counted in each request, whether or not it touches it.
  const header = writing.reduce(
    (sum, w) => sum + bytesOf(scoresAppend(w.record, {documents: [], replacing: []})) + 64,
    2,
  )
  const costOf = (doc: string) =>
    writing.reduce((sum, w) => {
      if (!w.scored.has(doc)) return sum
      const entry = w.entries.get(doc)
      return sum + (entry ? bytesOf(entry) + 1 : 0) + (w.replaces(doc) ? UNSET_BYTES : 0)
    }, 0)
  const chunks: string[][] = []
  let chunk: string[] = []
  let bytes = header
  for (const doc of fresh) {
    const cost = costOf(doc)
    if (chunk.length > 0 && bytes + cost > budget) {
      chunks.push(chunk)
      chunk = []
      bytes = header
    }
    chunk.push(doc)
    bytes += cost
  }
  chunks.push(chunk)
  const documents = chunks
    .map((docs) =>
      writing.flatMap((w) => {
        const here = docs.filter((doc) => w.scored.has(doc))
        return here.length > 0
          ? scoresAppend(w.record, {documents: here, replacing: here.filter(w.replaces)})
          : []
      }),
    )
    .filter((request) => request.length > 0)

  const kept = new Set(writing.map((w) => w.concept.id))
  const searches = newRounds.reduce(
    (sum, round) =>
      round.documents.length > 0
        ? sum + round.requests.filter((request) => kept.has(request.concept)).length
        : sum,
    0,
  )
  const scheme = firstPass
    ? calibrationWrite(input.scheme, calibration, input.now)
    : seen
      ? modelShiftWrite(input.scheme, seen, input.now)
      : []
  return {documents, scheme, searches}
}

/**
 * The share of every document-and-candidate pair at or above each minimum,
 * from each document's pool: a whole row where it was searched, its kept
 * scores otherwise. A kept pool whose lowest score clears a minimum may be
 * cut short for that band.
 */
function sharesOfPairs(
  documents: readonly RunDocument[],
  pools: ReadonlyMap<string, readonly Candidate[]>,
  candidates: number,
  mins: readonly number[],
): CurrentShares {
  const hits = mins.map(() => 0)
  const cutShort = mins.map(() => 0)
  for (const document of documents) {
    const pool = pools.get(document.id) ?? []
    mins.forEach((min, i) => {
      hits[i] += pool.filter((c) => c.score >= min).length
    })
    if (pool.length > 0 && pool.length < candidates) {
      const lowest = Math.min(...pool.map((c) => c.score))
      mins.forEach((min, i) => {
        if (lowest >= min) cutShort[i] += 1
      })
    }
  }
  const pairs = documents.length * candidates
  return {
    shares: hits.map((hit) => (pairs > 0 ? hit / pairs : 0)),
    pairs,
    documents: documents.length,
    cutShort,
  }
}
