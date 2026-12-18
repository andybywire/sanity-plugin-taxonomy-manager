/**
 * How many documents one semantic search scores (#279). Sanity doesn't
 * document a cap, and nothing was measured past `autotag`'s 73 articles: a cap
 * would lose matches on a large collection without an error. AutoTag's forward
 * searches also name their documents by id, so a full pass over 10,000
 * documents sends 10,000 ids with every search.
 *
 * Probe documents of a type of their own, which AutoTag never reads, are added
 * to `autotag`, their text drawn from the corpus's articles with a fixed seed.
 * The projection leaves the type out, so they're embedded whole (D19).
 *
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/scale-probe.ts --with-user-token -- --status
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/scale-probe.ts --with-user-token -- --seed 1500
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/scale-probe.ts --with-user-token -- --measure
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/scale-probe.ts --with-user-token -- --narrow 400
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/scale-probe.ts --with-user-token -- --grouped
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/scale-probe.ts --with-user-token -- --clean
 *
 * - **`--status`, `--seed <n>` and `--clean` spend no search.** `--seed` adds
 *   probes until there are `n`; `--clean` deletes every probe.
 * - **`--measure` spends three searches,** each one billed read of the
 *   organization's `embeddings-reads`, with Radiocarbon Dating's text, built
 *   by the plugin's own `forwardSearch`: scoped by type; scoped by every
 *   probe's id, as AutoTag sends them; and narrowed to 50 probes, among them
 *   the lowest-ranked and any the first search left unscored. If every probe
 *   is scored, and scores the same narrowed as in the full search, there's no
 *   cap at this size. It records what it found in `evidence/search-cap.json`,
 *   by the number of probes. Run it only with a go-ahead.
 */

import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

import {getCliClient} from 'sanity/cli'

import {conceptQueryText} from '../../../src/core/autoTag/query'
import {
  forwardGroups,
  forwardScoresFrom,
  forwardSearch,
  isScored,
  mergeForward,
  type ForwardScores,
} from '../../../src/core/autoTag/search'

const DATASET = 'autotag'
const TYPE = 'scaleProbe'
const CONCEPT = 'corpus-concept-radiocarbon-dating'
const SAMPLE = 50
const BATCH = 250
const HERE = fileURLToPath(new URL('.', import.meta.url))
const EVIDENCE = `${HERE}../../../docs/development/embeddings-tagging/evidence/search-cap.json`

const args = process.argv.slice(2)
const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({dataset: DATASET})
const published = {perspective: 'published' as const}

const probeId = (i: number) => `scale-probe-${String(i).padStart(5, '0')}`

/** A small seeded generator (mulberry32), so each probe's text is the same on every seeding. */
function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const countProbes = () => client.fetch<number>(`count(*[_type == $type])`, {type: TYPE}, published)

async function status() {
  const settings = await client.request({uri: `/datasets/${DATASET}/settings/embeddings`})
  console.log(`Embeddings: ${settings?.status}. Probes: ${await countProbes()}.`)
}

/** The corpus's paragraphs: each normal block of every article's body, 120 characters or more. */
async function paragraphs(): Promise<string[]> {
  const bodies = await client.fetch<{body: {_type: string; children?: {text?: string}[]}[]}[]>(
    `*[_type == "article"] | order(_id) {body}`,
    {},
    published,
  )
  return bodies.flatMap(({body}) =>
    (body ?? [])
      .filter((block) => block._type === 'block')
      .map((block) => (block.children ?? []).map((child) => child.text ?? '').join(''))
      .filter((text) => text.length >= 120),
  )
}

async function seed(target: number) {
  const have = await countProbes()
  if (have >= target) {
    console.log(`${have} probes already; nothing to add.`)
    return
  }
  const pool = await paragraphs()
  console.log(`Adding probes ${have + 1} to ${target}, from ${pool.length} paragraphs.`)
  for (let start = have + 1; start <= target; start += BATCH) {
    const transaction = client.transaction()
    for (let i = start; i < Math.min(start + BATCH, target + 1); i++) {
      const next = random(279_000 + i)
      const count = 2 + Math.floor(next() * 3)
      const picked = Array.from({length: count}, () => pool[Math.floor(next() * pool.length)])
      const title = picked[0].split(/(?<=[.!?])\s/)[0].slice(0, 90)
      transaction.createOrReplace({
        _id: probeId(i),
        _type: TYPE,
        index: i,
        title,
        body: picked.join('\n\n'),
      })
    }
    await transaction.commit({visibility: 'async'})
    process.stdout.write(`${Math.min(start + BATCH - 1, target)} `)
  }
  console.log(`\nDone: ${await countProbes()} probes.`)
}

async function clean() {
  const ids = await client.fetch<string[]>(
    `*[_type == $type]._id`,
    {type: TYPE},
    {perspective: 'raw'},
  )
  for (let start = 0; start < ids.length; start += 1000) {
    const transaction = client.transaction()
    for (const id of ids.slice(start, start + 1000)) transaction.delete(id)
    await transaction.commit({visibility: 'async'})
  }
  console.log(`Deleted ${ids.length} probes. ${await countProbes()} left.`)
}

type Row = {_id: string; _score: number}

/** One search, timed: its rows, how long it took, and how large its answer was. */
async function timed(request: {query: string; params: Record<string, unknown>}) {
  const start = Date.now()
  const rows = await client.fetch<Row[]>(request.query, request.params, published)
  return {rows, ms: Date.now() - start, bytes: JSON.stringify(rows).length}
}

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}
const round = (n: number) => Math.round(n * 10000) / 10000

async function measure() {
  const concept = await client.fetch<Record<string, string | null>>(
    `*[_id == $id][0]{prefLabel, definition, scopeNote, example}`,
    {id: CONCEPT},
    published,
  )
  const text = conceptQueryText(concept)
  const ids = await client.fetch<string[]>(
    `*[_type == $type] | order(_id) ._id`,
    {type: TYPE},
    published,
  )
  const settings = await client.request({uri: `/datasets/${DATASET}/settings/embeddings`})
  console.log(`${ids.length} probes; embeddings ${settings?.status}. Spending 3 searches.`)

  // 1. Scoped by type.
  const byType = await timed(forwardSearch({concept: CONCEPT, text, scope: {types: [TYPE]}}))
  const typeScores = forwardScoresFrom(byType.rows, CONCEPT)
  const scored = (score: number | undefined) => typeof score === 'number' && score > 0
  const scoredIds = ids.filter((id) => scored(typeScores.scores.get(id)))
  const unscored = ids.filter((id) => !scored(typeScores.scores.get(id)))
  const values = scoredIds.map((id) => typeScores.scores.get(id) as number)

  // 2. Scoped by every probe's id, as AutoTag sends a full pass.
  const byId = await timed(forwardSearch({concept: CONCEPT, text, scope: {ids}}))
  const idScores = forwardScoresFrom(byId.rows, CONCEPT)
  let idDiff = 0
  for (const id of scoredIds) {
    const other = idScores.scores.get(id)
    if (typeof other === 'number')
      idDiff = Math.max(idDiff, Math.abs(other - (typeScores.scores.get(id) as number)))
  }

  // 3. Narrowed: any probes the first search left unscored, the lowest-ranked, then some at random.
  const ascending = [...scoredIds].sort(
    (a, b) => (typeScores.scores.get(a) as number) - (typeScores.scores.get(b) as number),
  )
  const pick = random(279)
  const rest = scoredIds.filter((id) => !ascending.slice(0, 25).includes(id))
  const sample = [
    ...new Set([
      ...unscored.slice(0, 25),
      ...ascending.slice(0, 25),
      ...Array.from({length: SAMPLE}, () => rest[Math.floor(pick() * rest.length)]),
    ]),
  ]
    .filter((id): id is string => typeof id === 'string')
    .slice(0, SAMPLE)
  const narrowed = await timed(forwardSearch({concept: CONCEPT, text, scope: {ids: sample}}))
  const narrowScores = forwardScoresFrom(narrowed.rows, CONCEPT)
  let narrowDiff = 0
  const scoredOnlyNarrowed: string[] = []
  for (const id of sample) {
    const near = narrowScores.scores.get(id)
    const full = typeScores.scores.get(id)
    if (scored(near) && !scored(full)) scoredOnlyNarrowed.push(id)
    if (scored(near) && scored(full))
      narrowDiff = Math.max(narrowDiff, Math.abs((near as number) - (full as number)))
  }

  const level = {
    probes: ids.length,
    takenAt: new Date().toISOString(),
    embeddings: settings?.status ?? null,
    concept: CONCEPT,
    byType: {
      rows: byType.rows.length,
      scored: scoredIds.length,
      unscored: unscored.length,
      self: typeScores.self,
      min: values.length ? round(values.reduce((m, v) => Math.min(m, v), Infinity)) : null,
      median: values.length ? round(median(values)) : null,
      max: values.length ? round(values.reduce((m, v) => Math.max(m, v), -Infinity)) : null,
      distinct: new Set(values).size,
      ms: byType.ms,
      bytes: byType.bytes,
    },
    byId: {
      rows: byId.rows.length,
      scored: ids.filter((id) => scored(idScores.scores.get(id))).length,
      self: idScores.self,
      maxDifferenceFromByType: round(idDiff),
      ms: byId.ms,
      bytes: byId.bytes,
      idsSent: ids.length,
    },
    narrowed: {
      sample: sample.length,
      fromUnscored: Math.min(unscored.length, 25),
      rows: narrowed.rows.length,
      scored: sample.filter((id) => scored(narrowScores.scores.get(id))).length,
      self: narrowScores.self,
      maxDifferenceFromByType: round(narrowDiff),
      scoredOnlyNarrowed: scoredOnlyNarrowed.length,
      ms: narrowed.ms,
    },
  }
  console.log(JSON.stringify(level, null, 2))

  const evidence = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, 'utf8')) : {levels: {}}
  evidence.dataset = DATASET
  evidence.apiVersion = '2025-02-19'
  evidence.levels[String(ids.length)] = level
  writeFileSync(EVIDENCE, `${JSON.stringify(evidence, null, 2)}\n`)
  console.log(`Saved to evidence/search-cap.json under ${ids.length}.`)
}

/**
 * `--narrow <n>`: one search scoped to `n` probes picked with a fixed seed, to tell a fixed cap
 * from one that grows with the scope: a fixed cap scores the same number whatever `n` is.
 */
async function narrow(n: number) {
  const concept = await client.fetch<Record<string, string | null>>(
    `*[_id == $id][0]{prefLabel, definition, scopeNote, example}`,
    {id: CONCEPT},
    published,
  )
  const all = await client.fetch<string[]>(
    `*[_type == $type] | order(_id) ._id`,
    {type: TYPE},
    published,
  )
  const pick = random(279 + n)
  const scope = [...all].sort(() => pick() - 0.5).slice(0, n)
  console.log(`Spending 1 search, scoped to ${scope.length} of ${all.length} probes.`)
  const search = await timed(
    forwardSearch({concept: CONCEPT, text: conceptQueryText(concept), scope: {ids: scope}}),
  )
  const scores = forwardScoresFrom(search.rows, CONCEPT)
  const scored = scope.filter((id) => (scores.scores.get(id) ?? 0) > 0).length
  const result = {
    probes: all.length,
    scope: scope.length,
    rows: search.rows.length,
    scored,
    self: scores.self,
    ms: search.ms,
    takenAt: new Date().toISOString(),
  }
  console.log(JSON.stringify(result, null, 2))
  const evidence = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, 'utf8')) : {levels: {}}
  evidence.scopes = {...(evidence.scopes ?? {}), [String(scope.length)]: result}
  writeFileSync(EVIDENCE, `${JSON.stringify(evidence, null, 2)}\n`)
}

/**
 * `--grouped`: the live check of grouped searches (#281, D64). One concept searched over every
 * probe the way AutoTag does now, in groups of 199 merged into one answer, then once over all of
 * them, capped. Spends one search per group and one more: 9 for 1,500 probes. Did every probe
 * get a score, and are the capped search's scored probes exactly the top by the grouped scores?
 */
async function grouped() {
  const concept = await client.fetch<Record<string, string | null>>(
    `*[_id == $id][0]{prefLabel, definition, scopeNote, example}`,
    {id: CONCEPT},
    published,
  )
  const text = conceptQueryText(concept)
  const ids = await client.fetch<string[]>(
    `*[_type == $type] | order(_id) ._id`,
    {type: TYPE},
    published,
  )
  const groups = forwardGroups(ids)
  console.log(
    `${ids.length} probes in ${groups.length} groups. Spending ${groups.length + 1} searches.`,
  )

  let merged: ForwardScores | null = null
  const times: number[] = []
  const selves: number[] = []
  for (const group of groups) {
    const search = await timed(forwardSearch({concept: CONCEPT, text, scope: {ids: group}}))
    const answer = forwardScoresFrom(search.rows, CONCEPT)
    times.push(search.ms)
    if (answer.self !== null) selves.push(answer.self)
    merged = merged ? mergeForward(merged, answer) : answer
  }
  const scores = (merged as ForwardScores).scores
  const scoredInGroups = ids.filter((id) => isScored(scores.get(id))).length

  const all = await timed(forwardSearch({concept: CONCEPT, text, scope: {ids}}))
  const capped = forwardScoresFrom(all.rows, CONCEPT)
  const cappedIds = ids.filter((id) => capped.scores.has(id))
  const ranked = ids
    .filter((id) => scores.has(id))
    .sort((a, b) => (scores.get(b) as number) - (scores.get(a) as number))
  const top = new Set(ranked.slice(0, cappedIds.length))
  let lowestCapped = Infinity
  let highestOther = -Infinity
  let difference = 0
  for (const id of ids) {
    const grouped = scores.get(id)
    if (grouped === undefined) continue
    if (capped.scores.has(id)) {
      lowestCapped = Math.min(lowestCapped, grouped)
      difference = Math.max(difference, Math.abs((capped.scores.get(id) as number) - grouped))
    } else highestOther = Math.max(highestOther, grouped)
  }
  const sortedTimes = [...times].sort((a, b) => a - b)

  const result = {
    probes: ids.length,
    takenAt: new Date().toISOString(),
    groups: groups.length,
    groupSizes: groups.map((g) => g.length),
    scoredInGroups,
    selfMatches: {lowest: round(Math.min(...selves)), highest: round(Math.max(...selves))},
    msPerGroup: {
      fastest: sortedTimes[0],
      median: median(sortedTimes),
      slowest: sortedTimes[sortedTimes.length - 1],
    },
    capped: {
      scored: cappedIds.length,
      amongTheTopByGroupedScores: cappedIds.filter((id) => top.has(id)).length,
      lowestGroupedScoreAmongThem: round(lowestCapped),
      highestGroupedScoreAmongTheRest: round(highestOther),
      largestDifferenceFromGrouped: round(difference),
      ms: all.ms,
    },
  }
  console.log(JSON.stringify(result, null, 2))
  const evidence = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, 'utf8')) : {levels: {}}
  evidence.grouped = {...(evidence.grouped ?? {}), [String(ids.length)]: result}
  writeFileSync(EVIDENCE, `${JSON.stringify(evidence, null, 2)}\n`)
  console.log(`Saved to evidence/search-cap.json under grouped.${ids.length}.`)
}

if (args.includes('--status')) await status()
else if (args.includes('--grouped')) await grouped()
else if (args.includes('--narrow')) await narrow(Number(args[args.indexOf('--narrow') + 1]))
else if (args.includes('--seed')) await seed(Number(args[args.indexOf('--seed') + 1]))
else if (args.includes('--clean')) await clean()
else if (args.includes('--measure')) await measure()
else {
  console.error(
    'Pass --status, --seed <n> or --clean (no searches), or --measure (spends 3 searches).',
  )
  process.exit(1)
}
