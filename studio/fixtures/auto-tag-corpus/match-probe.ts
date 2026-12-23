/**
 * Measures what Find matches would show (#304, D96): each sampled article's
 * text, chunked as the input chunks it, searched against Human Past's
 * candidates; and how Sanity scores a document with a draft.
 *
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/match-probe.ts --with-user-token -- --plan
 *
 * `--plan` spends no search. **Each search is one billed read** of the
 * organization's `embeddings-reads`: run `--run` only with the count stated and
 * a go-ahead.
 */
import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

import {getCliClient} from 'sanity/cli'

import {chunkContent} from '../../../src/core/autoTag/chunks'
import {
  runConceptsFrom,
  SCHEME_CONCEPTS_QUERY,
  type SchemeConceptsResult,
} from '../../../src/core/autoTag/runQueries'
import {conceptQueryText} from '../../../src/core/autoTag/query'
import {chunkSearch} from '../../../src/core/autoTag/search'
import {DEFAULT_SELECTION_RULES, isCandidateConcept} from '../../../src/core/autoTag/selection'

const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({dataset: 'autotag'})
const SCHEME = 'corpus-scheme-human-past'
type Doc = {_id: string; _updatedAt: string; title?: string; body?: unknown}

const record = await client.fetch(
  '*[_id == $id][0]{calibration, floors, modelShift, lastRun{at, spent}, staged, "drafted": defined(drafted)}',
  {id: `autoTag.${SCHEME}`},
  {perspective: 'raw'},
)
console.log('scheme record', JSON.stringify(record))
const settings = await client.request({url: '/datasets/autotag/settings/embeddings'})
console.log('settings', JSON.stringify(settings))
const concepts = runConceptsFrom(
  await client.fetch<SchemeConceptsResult>(
    SCHEME_CONCEPTS_QUERY,
    {scheme: SCHEME},
    {perspective: 'published'},
  ),
)
const candidates = concepts.filter((c) => isCandidateConcept(c, DEFAULT_SELECTION_RULES))
const articles = await client.fetch<Doc[]>(
  '*[_type == "article"] | order(_id) {_id, _updatedAt, title, body}',
  {},
  {perspective: 'published'},
)
const drafts = await client.fetch<Doc[]>(
  '*[_type in ["article", "post"] && _id in path("drafts.**")] {_id, _updatedAt, title, body}',
  {},
  {perspective: 'raw'},
)
const chunksOf = (d: Doc) => chunkContent([d.title, d.body])
console.log(`${candidates.length} candidates, ${articles.length} published articles`)
for (const every of [3, 4, 5]) {
  const sample = articles.filter((_, i) => i % every === 0)
  console.log(
    `every ${every}: ${sample.length} articles, ${sample.reduce((n, d) => n + chunksOf(d).length, 0)} searches`,
  )
}
const jomon = 'corpus-article-jomon'
const [draftText, publishedText] = [drafts, articles].map((list) =>
  chunksOf(list.find((d) => d._id.endsWith(jomon))!)
    .join('\n\n')
    .split(/(?<=[.!?])\s+|\n+/),
)
console.log(
  'jomon, draft only:',
  draftText.filter((l) => !publishedText.includes(l)),
)
console.log(
  'jomon, published only:',
  publishedText.filter((l) => !draftText.includes(l)),
)
if (!process.argv.includes('--run')) process.exit(0)

// Every fourth article, and three searches of one article with a draft: 62 in all.
const CAP = 65
const EVIDENCE = fileURLToPath(
  new URL(
    '../../../docs/development/embeddings-tagging/evidence/match-probe.json',
    import.meta.url,
  ),
)
const PASS = EVIDENCE.replace('match-probe', 'autotag-pass-1')
const intents = new Map<string, string[]>(
  JSON.parse(readFileSync(PASS, 'utf8')).docs.map((d: {_id: string; intent: string[]}) => [
    d._id,
    d.intent,
  ]),
)
let spent = 0
const spend = <T>(query: string, params: Record<string, unknown>, perspective: string) => {
  if (spent >= CAP) throw new Error(`Stopped at ${CAP} searches.`)
  spent++
  return client.fetch<T>(query, params, {perspective: perspective as 'raw'})
}
const evidence = {
  dataset: 'autotag',
  scheme: SCHEME,
  takenAt: new Date().toISOString(),
  spent: 0,
  concepts: candidates.map((c) => c.id),
  draft: {} as Record<string, unknown>,
  articles: [] as {_id: string; intent: string[]; chunks: Record<string, number>[]}[],
}
// Saved after every search, so nothing paid for is lost.
const save = () => writeFileSync(EVIDENCE, `${JSON.stringify({...evidence, spent}, null, 1)}\n`)

// The draft first: which text each perspective scores, and what comes back with it.
const [concept] = candidates.filter((c) => intents.get(jomon)?.includes(c.id))
for (const [perspective, ids] of [
  ['raw', [jomon, `drafts.${jomon}`]],
  ['drafts', [jomon]],
  ['published', [jomon]],
] as const) {
  evidence.draft[perspective] = await spend(
    '*[_id == $self || _id in $ids] | score(text::semanticSimilarity($searchQuery)) {_id, _score, _embeddings}',
    {self: concept.id, ids, searchQuery: conceptQueryText(concept)},
    perspective,
  )
  save()
}

for (const article of articles.filter((_, i) => i % 4 === 0)) {
  const entry = {
    _id: article._id,
    intent: intents.get(article._id) ?? [],
    chunks: [] as Record<string, number>[],
  }
  evidence.articles.push(entry)
  for (const text of chunksOf(article)) {
    const {query, params} = chunkSearch({text, concepts: evidence.concepts})
    const rows = await spend<{concept: string; score: number}[]>(query, params, 'published')
    entry.chunks.push(Object.fromEntries(rows.map((r) => [r.concept, r.score])))
    save()
  }
}
console.log(`Spent ${spent} searches; saved ${evidence.articles.length} articles.`)
