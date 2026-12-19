/**
 * Auto Tag's full forward pass over the dev corpus (#208): every candidate
 * concept in Human Past scored against every article in `autotag`, one
 * semantic search per concept. It drives the plugin's own pure core directly;
 * the data port is for the Studio.
 *
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/pass.ts --with-user-token -- --plan
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/pass.ts --with-user-token -- --run
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/pass.ts --with-user-token -- --check
 *
 * `--plan` spends no search: it reads the scheme, its concepts and the
 * articles, applies the candidate rule (D11), and says how many searches a run
 * would spend. `--run` spends them, one at a time and never retried, then
 * calibrates (D12, D14), tags every article, compares the tags with each
 * article's `intent`, saves the evidence, and writes the records.
 *
 * `--check` spends no search either (#212). It reads a run's inputs the way the
 * plugin does (`core/autoTag/runQueries`), plans a run with the engine
 * (`core/autoTag/run`), assembles every field from stored scores alone, and
 * compares the tags with the evidence `--run` saved. With nothing changed since,
 * the plan should be 0 searches and the tags the same.
 *
 * **Each search is one billed read** of the organization's `embeddings-reads`.
 * Run `--run` only with the count stated and a go-ahead.
 */

import {existsSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

import {getCliClient} from 'sanity/cli'

import {
  calibrate,
  recalibrationAdvice,
  withCalibration,
} from '../../../src/core/autoTag/calibration'
import {DEFAULT_SEARCH_CAP} from '../../../src/core/autoTag/config'
import {parseEmbeddingsSettings} from '../../../src/core/autoTag/coverage'
import {conceptFingerprint, documentFingerprint} from '../../../src/core/autoTag/fingerprint'
import {tagMatrix, type ScoreMatrix} from '../../../src/core/autoTag/matrix'
import {conceptQueryText} from '../../../src/core/autoTag/query'
import {
  calibrationWrite,
  scoresWrite,
  type RecordMutation,
} from '../../../src/core/autoTag/recordWrites'
import {
  emptyConceptRecord,
  heldFloors,
  heldMatching,
  heldModelShift,
  recordId,
  retainScores,
  withScores,
  type ConceptRecord,
  type SchemeRecord,
} from '../../../src/core/autoTag/records'
import {assembleRun, planRun, selectRun, type RunInput} from '../../../src/core/autoTag/run'
import {
  SCHEME_CONCEPTS_QUERY,
  runConceptsFrom,
  runDocumentsFrom,
  runDocumentsQuery,
  type RunDocumentRow,
  type SchemeConceptsResult,
} from '../../../src/core/autoTag/runQueries'
import {forwardScoresFrom, forwardSearch} from '../../../src/core/autoTag/search'
import {
  DEFAULT_SELECTION_RULES,
  isCandidateConcept,
  type Tag,
} from '../../../src/core/autoTag/selection'

const SCHEME_ID = '1Gy2ky'
const DATASET = 'autotag'
const HERE = fileURLToPath(new URL('.', import.meta.url))
const EVIDENCE = `${HERE}../../../docs/development/embeddings-tagging/evidence/autotag-pass-1.json`

const flags = new Set(process.argv.slice(2))
const run = flags.has('--run')
const check = flags.has('--check')
if (!run && !check && !flags.has('--plan')) {
  console.error(
    'Pass --plan or --check (no searches), or --run (spends one search per candidate concept).',
  )
  process.exit(1)
}

const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({dataset: DATASET})
const rules = DEFAULT_SELECTION_RULES

type ConceptDoc = {
  _id: string
  prefLabel: string
  definition?: string | null
  scopeNote?: string | null
  example?: string | null
  broader: string[] | null
}

const scheme = await client.fetch<{_id: string; top: string[] | null; concepts: string[] | null}>(
  `*[_type == "skosConceptScheme" && schemeId == $schemeId][0]{
    _id, "top": topConcepts[]._ref, "concepts": concepts[]._ref
  }`,
  {schemeId: SCHEME_ID},
  {perspective: 'published'},
)
const top = new Set(scheme.top ?? [])
const conceptDocs = await client.fetch<ConceptDoc[]>(
  `*[_id in $ids]{_id, prefLabel, definition, scopeNote, example, "broader": broader[]._ref}`,
  {ids: [...(scheme.top ?? []), ...(scheme.concepts ?? [])]},
  {perspective: 'published'},
)
const inScheme = new Set(conceptDocs.map((c) => c._id))
const broaderOf = new Map(
  conceptDocs.map((c) => [c._id, (c.broader ?? []).filter((id) => inScheme.has(id))]),
)
const hasNarrower = (id: string) => [...broaderOf.values()].some((list) => list.includes(id))
const candidates = conceptDocs
  .filter((c) => isCandidateConcept({top: top.has(c._id), hasNarrower: hasNarrower(c._id)}, rules))
  .sort((a, b) => (a._id < b._id ? -1 : 1))

const articles = await client.fetch<
  {_id: string; title: string; shortDescription: string; body: unknown}[]
>(
  `*[_type == "article"] | order(_id) {_id, title, shortDescription, body}`,
  {},
  {
    perspective: 'published',
  },
)

// Each article's intent, by concept id, from its source file.
const labelToId = new Map(conceptDocs.map((c) => [c.prefLabel, c._id]))
const intents = new Map<string, string[]>()
for (const file of readdirSync(`${HERE}articles`).filter((f) => f.endsWith('.md'))) {
  const line = readFileSync(`${HERE}articles/${file}`, 'utf8')
    .split('\n')
    .find((l) => l.startsWith('intent:'))
  // An empty `intent:` is an article written about no concept in particular.
  const labels = line
    ? line
        .slice('intent:'.length)
        .split('|')
        .map((l) => l.trim())
        .filter(Boolean)
    : []
  intents.set(
    `corpus-article-${file.slice(0, -3)}`,
    labels.map((l) => labelToId.get(l) ?? l),
  )
}

console.log(
  `Human Past: ${conceptDocs.length} concepts, ${candidates.length} candidates under topConcepts: "${rules.topConcepts}".`,
)
console.log(`Articles in ${DATASET}: ${articles.length}.`)
console.log(`A run spends ${candidates.length} searches, one per candidate concept.`)
if (check) {
  await checkAgainstEvidence()
  process.exit(0)
}
if (!run) process.exit(0)

if (existsSync(EVIDENCE) && !flags.has('--force')) {
  console.error(`${EVIDENCE} exists. Pass --force to replace it.`)
  process.exit(1)
}

// The pass: one forward search per candidate, sequentially, never retried.
const takenAt = new Date().toISOString()
const scored: ScoreMatrix['concepts'][number][] = []
const queries = new Map<string, string>()
let searches = 0
for (const concept of candidates) {
  const text = conceptQueryText(concept)
  queries.set(concept._id, text)
  const {query, params} = forwardSearch({concept: concept._id, text, scope: {types: ['article']}})
  searches += 1
  const rows = await client.fetch<{_id: string; _score: number}[]>(query, params, {
    perspective: 'published',
  })
  const {self, scores} = forwardScoresFrom(rows, concept._id)
  if (self === null) throw new Error(`${concept._id} has no self-match: is it embedded?`)
  scored.push({
    id: concept._id,
    broader: broaderOf.get(concept._id) ?? [],
    self,
    scores: Object.fromEntries(scores),
  })
  process.stdout.write(`\r${searches}/${candidates.length} searches`)
}
console.log('')

const matrix: ScoreMatrix = {docs: articles.map((a) => ({id: a._id})), concepts: scored}
const calibration = calibrate(matrix)
const calibrated = withCalibration(rules, calibration)
const tagged = tagMatrix(matrix, calibration.floor, calibrated)

// The tags against each article's intent: a comparison, not ground truth.
const label = new Map(conceptDocs.map((c) => [c._id, c.prefLabel]))
let primary = 0
let any = 0
let intended = 0
let found = 0
const slots = new Map<string, number>()
const used = new Set<string>()
for (const [doc, tags] of tagged) {
  const intent = intents.get(doc) ?? []
  const ids = new Set(tags.map((t) => t.concept))
  if (intent[0] && ids.has(intent[0])) primary += 1
  if (intent.some((c) => ids.has(c))) any += 1
  intended += intent.length
  found += intent.filter((c) => ids.has(c)).length
  for (const t of tags) {
    used.add(t.concept)
    const slot = t.slot.kind === 'band' ? `band ${t.slot.band}` : t.slot.kind
    slots.set(slot, (slots.get(slot) ?? 0) + 1)
  }
}
const tagCounts = [...tagged.values()].map((t) => t.length)
const summary = {
  searches,
  calibration,
  rules: calibrated,
  intents: {
    articles: tagged.size,
    withIntent: [...tagged.keys()].filter((doc) => (intents.get(doc) ?? []).length > 0).length,
    primaryTagged: primary,
    anyTagged: any,
    intendedConcepts: intended,
    intendedTagged: found,
  },
  tags: {
    total: tagCounts.reduce((a, b) => a + b, 0),
    perArticle: {min: Math.min(...tagCounts), max: Math.max(...tagCounts)},
    slots: Object.fromEntries(slots),
    conceptsUsed: used.size,
  },
}
console.log(JSON.stringify(summary, null, 2))

const tagsOut = (tags: Tag[]) =>
  tags.map((t) => ({
    concept: t.concept,
    prefLabel: label.get(t.concept),
    score: Math.round(t.score * 1e4) / 1e4,
    slot: t.slot.kind === 'band' ? `band ${t.slot.band}` : t.slot.kind,
  }))
writeFileSync(
  EVIDENCE,
  JSON.stringify(
    {
      dataset: DATASET,
      scheme: scheme._id,
      takenAt,
      queryFields: ['prefLabel', 'definition', 'scopeNote', 'example'],
      summary,
      docs: articles.map((a) => ({
        _id: a._id,
        title: a.title,
        intent: intents.get(a._id) ?? [],
        tags: tagsOut(tagged.get(a._id) ?? []),
      })),
      concepts: scored.map((c) => ({
        _id: c.id,
        prefLabel: label.get(c.id),
        broader: c.broader,
        query: queries.get(c.id),
        self: c.self,
        scores: c.scores,
      })),
    },
    null,
    2,
  ) + '\n',
)
console.log(`Evidence saved: ${EVIDENCE}`)

// The records: each concept's kept scores, and the scheme's calibration.
const fingerprints = new Map(
  articles.map((a) => [
    a._id,
    documentFingerprint({title: a.title, shortDescription: a.shortDescription, body: a.body}),
  ]),
)
const retained = retainScores(matrix, calibration.floor)
const mutations: RecordMutation[] = []
for (const concept of candidates) {
  const kept = new Set((retained.get(concept._id) ?? []).map(({doc}) => doc))
  const searched = scored.find((c) => c.id === concept._id)!
  const record = withScores(emptyConceptRecord(concept._id), {
    scheme: scheme._id,
    queryFingerprint: conceptFingerprint(concept),
    self: searched.self,
    scoredAt: takenAt,
    scores: articles.map((a) => ({
      doc: a._id,
      raw: searched.scores[a._id],
      docFingerprint: fingerprints.get(a._id)!,
      kept: kept.has(a._id),
    })),
  })
  mutations.push(...scoresWrite(record))
}
mutations.push(...calibrationWrite(scheme._id, calibration, takenAt))
await client.mutate(mutations as never)
console.log(`Records written: ${candidates.length} concepts and the scheme, in one transaction.`)

/**
 * `--check`: a run's inputs read as the plugin reads them, planned and
 * assembled from stored scores alone, against the evidence. No search.
 */
async function checkAgainstEvidence() {
  const settings = parseEmbeddingsSettings(
    await client.request({uri: `/datasets/${DATASET}/settings/embeddings`}),
  )
  const projection = settings?.projection ?? null
  const concepts = runConceptsFrom(
    await client.fetch<SchemeConceptsResult>(
      SCHEME_CONCEPTS_QUERY,
      {scheme: scheme._id},
      {perspective: 'drafts'},
    ),
  )
  const specs = [
    {
      documentType: 'article',
      field: 'themes',
      kind: 'array' as const,
      limit: 6,
      contentFields: ['body'],
    },
  ]
  const {query, params} = runDocumentsQuery(specs, projection)
  const documents = runDocumentsFrom(
    await client.fetch<RunDocumentRow[]>(query, params, {perspective: 'drafts'}),
    specs,
    projection,
  )
  const records = await client.fetch<ConceptRecord[]>(
    `*[_id in $ids]`,
    {ids: concepts.map((c) => recordId(c.id))},
    {perspective: 'raw'},
  )
  const schemeRecord = await client.fetch<Pick<
    SchemeRecord,
    'calibration' | 'floors' | 'matching' | 'modelShift'
  > | null>(
    `*[_id == $id][0]{calibration, floors, matching, modelShift}`,
    {id: recordId(scheme._id)},
    {perspective: 'raw'},
  )
  const input: RunInput = {
    scheme: scheme._id,
    concepts,
    documents,
    records,
    calibration: schemeRecord?.calibration ?? null,
    floors: heldFloors(schemeRecord),
    held: heldMatching(schemeRecord),
    modelShift: heldModelShift(schemeRecord),
    rules,
    recalibrate: false,
    cap: DEFAULT_SEARCH_CAP,
  }
  const plan = planRun(input)
  console.log(
    `\n--check: read ${concepts.length} concepts, ${documents.length} documents, ${records.length} records.`,
  )
  console.log(
    `Plan: ${plan.mode}, ${plan.estimate} searches; stale concepts ${plan.staleConcepts.length}, stale documents ${plan.staleDocuments.length}.`,
  )
  const {changes} = plan
  console.log(
    `Changed: documents ${changes.documents.added.length} added, ${changes.documents.edited.length} edited; concepts ${changes.concepts.added.length} added, ${changes.concepts.edited.length} edited.`,
  )
  if (plan.estimate > 0) {
    console.log('Something changed since the pass, so the tags are not compared.')
    return
  }
  const outcome = assembleRun({...input, now: new Date().toISOString()}, plan, {forward: new Map()})
  const {shares, cutShort} = outcome.currentShares
  const advice = recalibrationAdvice(outcome.calibration, outcome.currentShares)
  console.log(
    `Held thresholds catch ${shares.map((v) => `${(v * 100).toFixed(1)}%`).join(' / ')} of all pairs` +
      ` (documents possibly cut short: ${cutShort.join(' / ')}); advice: ${advice ? JSON.stringify(advice) : 'none'}.`,
  )
  const evidence = JSON.parse(readFileSync(EVIDENCE, 'utf8')) as {
    docs: {_id: string; tags: {concept: string; slot: string; score: number}[]}[]
  }
  // The first pass tagged empty fields with every-field matches, under v5's rules
  // (`DEFAULT_SELECTION_RULES`) at the held calibration; existing tags don't come in.
  const selection = selectRun(outcome, withCalibration(rules, outcome.calibration))
  let same = 0
  const differences: string[] = []
  for (const doc of evidence.docs) {
    const planned = (selection.get(doc._id)?.get('themes')?.tags ?? []).map((t) => ({
      concept: t.concept,
      slot: t.slot.kind === 'band' ? `band ${t.slot.band}` : t.slot.kind,
      score: t.score === null ? null : Math.round(t.score * 1e4) / 1e4,
    }))
    const expected = doc.tags.map(({concept, slot, score}) => ({concept, slot, score}))
    if (JSON.stringify(planned) === JSON.stringify(expected)) same += 1
    else
      differences.push(
        `${doc._id}: planned ${JSON.stringify(planned)} vs ${JSON.stringify(expected)}`,
      )
  }
  console.log(
    `Tags from stored scores match the evidence on ${same} of ${evidence.docs.length} articles; ${outcome.mutations.length} record writes planned; skipped ${outcome.skipped.length}.`,
  )
  for (const line of differences.slice(0, 5)) console.log(`  ${line}`)
}
