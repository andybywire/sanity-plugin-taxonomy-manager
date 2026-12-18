/**
 * The staging writer against a real dataset (#221, D27): the actions
 * `core/autoTag/stage` builds, sent the way the Studio adapter sends them, to
 * `autotag` only. **It spends no search:** it plans from the stored scores and
 * stops if the plan would search.
 *
 *   pnpm --filter studio exec sanity exec fixtures/auto-tag-corpus/stage-check.ts --with-user-token
 *
 * It creates a release, stages three articles into it, reads the versions
 * back, stages one again, then archives and deletes the release, checking the
 * drafts and published documents are untouched throughout.
 */

import {getCliClient} from 'sanity/cli'

import {DEFAULT_SEARCH_CAP} from '../../../src/core/autoTag/config'
import {parseEmbeddingsSettings} from '../../../src/core/autoTag/coverage'
import {
  heldFloors,
  heldMatching,
  heldModelShift,
  recordId,
  type ConceptRecord,
  type SchemeRecord,
} from '../../../src/core/autoTag/records'
import {withCalibration} from '../../../src/core/autoTag/calibration'
import {assembleRun, planRun, selectRun, type RunInput} from '../../../src/core/autoTag/run'
import {
  SCHEME_CONCEPTS_QUERY,
  runConceptsFrom,
  runDocumentsFrom,
  runDocumentsQuery,
  type RunDocumentRow,
  type SchemeConceptsResult,
} from '../../../src/core/autoTag/runQueries'
import {DEFAULT_SELECTION_RULES} from '../../../src/core/autoTag/selection'
import {
  fieldKinds,
  releaseCreateAction,
  seedFor,
  seedIds,
  stagingActions,
  stagingSeedsQuery,
  tagChanges,
  type DocumentChange,
  type SeedDocument,
  type StagingAction,
} from '../../../src/core/autoTag/stage'

/** The scheme's `schemeId` field, not its document id: looked up below. */
const SCHEME_ID = '1Gy2ky'
const DATASET = 'autotag'
const RELEASE = 'rAutoTagCheck'
const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({dataset: DATASET})

const post = (actions: readonly StagingAction[]) =>
  client.request({uri: `/data/actions/${DATASET}`, method: 'POST', body: {actions}})

const refs = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.map((item) => String((item as {_ref?: unknown})._ref).replace(/^drafts\./, ''))
    : []

let key = 0
const newKey = () => `check${(key += 1)}`

// --- Plan from stored scores, as the panel would, spending nothing.
const specs = [
  {
    documentType: 'article',
    field: 'themes',
    kind: 'array' as const,
    limit: 6,
    contentFields: ['body'],
  },
]
const scheme = await client.fetch<{_id: string} | null>(
  `*[_type == "skosConceptScheme" && schemeId == $schemeId][0]{_id}`,
  {schemeId: SCHEME_ID},
  {perspective: 'published'},
)
if (!scheme) {
  console.error(`No scheme with schemeId ${SCHEME_ID}.`)
  process.exit(1)
}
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
  rules: DEFAULT_SELECTION_RULES,
  recalibrate: false,
  cap: DEFAULT_SEARCH_CAP,
}
const plan = planRun(input)
console.log(`Plan: ${plan.mode}, ${plan.estimate} searches.`)
if (plan.mode !== 'none') {
  console.error(`The plan is ${plan.mode}, not none. Stopping: this check spends nothing.`)
  process.exit(1)
}
const outcome = assembleRun({...input, now: new Date().toISOString()}, plan, {forward: new Map()})
const allChanges = tagChanges(
  selectRun(outcome, withCalibration(DEFAULT_SELECTION_RULES, outcome.calibration)),
)
console.log(`All matches would change ${allChanges.length} of ${documents.length} articles.`)
const changes: DocumentChange[] = allChanges.slice(0, 3)
if (changes.length === 0) {
  console.error('Nothing to stage.')
  process.exit(1)
}

// --- What the drafts and published documents look like before.
const baseIds = changes.flatMap(({document}) => [document, `drafts.${document}`])
const revsBefore = await client.fetch<{_id: string; _rev: string}[]>(
  `*[_id in $ids]{_id, _rev}`,
  {ids: baseIds},
  {perspective: 'raw'},
)
console.log(`Bases before: ${revsBefore.map((d) => d._id).join(', ')}`)

// --- Create the release, in its own request.
const existing = await client.fetch<unknown>(
  `*[_id == $id][0]{_id}`,
  {id: `_.releases.${RELEASE}`},
  {perspective: 'raw'},
)
if (existing) {
  console.error(`Release ${RELEASE} already exists; delete it before running the check again.`)
  process.exit(1)
}
await post([releaseCreateAction(RELEASE, 'Auto Tag staging check')])
console.log(`Created release ${RELEASE}.`)

// --- Stage, one request per document, as the adapter does.
async function stage(list: readonly DocumentChange[]) {
  const seeds = await client.fetch<SeedDocument[]>(
    stagingSeedsQuery(specs),
    {ids: seedIds(list, RELEASE)},
    {perspective: 'raw'},
  )
  const adding = [...new Set(list.flatMap((c) => c.fields.flatMap((f) => f.add)))]
  const published = new Set(
    await client.fetch<string[]>('*[_id in $ids]._id', {ids: adding}, {perspective: 'raw'}),
  )
  const found = new Map(seeds.map((s) => [s._id, s]))
  const results: {document: string; actions: string[]; seed: string; error?: string}[] = []
  for (const change of list) {
    const seed = seedFor(change.document, RELEASE, found)
    if (!seed) {
      results.push({document: change.document, actions: [], seed: 'none', error: 'no version'})
      continue
    }
    const actions = stagingActions({
      release: RELEASE,
      ...seed,
      change,
      kindOf: fieldKinds(specs),
      published,
      newKey,
    })
    try {
      await post(actions)
      results.push({
        document: change.document,
        actions: actions.map((a) => a.actionType.replace('sanity.action.', '')),
        seed: seed.seed._id,
      })
    } catch (error) {
      results.push({
        document: change.document,
        actions: actions.map((a) => a.actionType),
        seed: seed.seed._id,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return {results, found}
}

const first = await stage(changes)
for (const r of first.results)
  console.log(
    `Staged ${r.document} from ${r.seed}: ${r.actions.join(' + ')}${r.error ? ` FAILED: ${r.error}` : ''}`,
  )

// --- Read the versions back.
const versionIds = changes.map(({document}) => `versions.${RELEASE}.${document}`)
const versions = await client.fetch<SeedDocument[]>(
  `*[_id in $ids]{_id, _rev, _type, title, "bodyBlocks": count(body), themes}`,
  {ids: versionIds},
  {perspective: 'raw'},
)
let fieldsOk = 0
for (const change of changes) {
  const version = versions.find((v) => v._id === `versions.${RELEASE}.${change.document}`)
  const seed = seedFor(change.document, RELEASE, first.found)?.seed
  const field = change.fields[0]
  const expected = [
    ...refs(seed?.themes).filter((r) => !field.remove.includes(r)),
    ...field.add.filter((a) => !refs(seed?.themes).includes(a)),
  ]
  const got = refs(version?.themes)
  const ok = JSON.stringify(got) === JSON.stringify(expected)
  if (ok) fieldsOk += 1
  console.log(
    `  ${change.document}: version ${version ? 'exists' : 'MISSING'}, title "${version?.title}", ${version?.bodyBlocks} body blocks; themes ${ok ? 'as planned' : `MISMATCH got ${JSON.stringify(got)} expected ${JSON.stringify(expected)}`}`,
  )
}
console.log(`Versions as planned: ${fieldsOk} of ${changes.length}.`)

// --- Stage one again: it is in the release now, so only an edit is sent.
const again = await stage(changes.slice(0, 1))
for (const r of again.results)
  console.log(
    `Staged again ${r.document} from ${r.seed}: ${r.actions.join(' + ')}${r.error ? ` FAILED: ${r.error}` : ''}`,
  )
const reread = await client.fetch<SeedDocument | null>(
  `*[_id == $id][0]{_id, themes}`,
  {id: versionIds[0]},
  {perspective: 'raw'},
)
console.log(`  after staging again, themes: ${JSON.stringify(refs(reread?.themes))}`)

// --- The bases are untouched.
const revsAfter = await client.fetch<{_id: string; _rev: string}[]>(
  `*[_id in $ids]{_id, _rev}`,
  {ids: baseIds},
  {perspective: 'raw'},
)
const untouched = revsBefore.every((b) => revsAfter.find((a) => a._id === b._id)?._rev === b._rev)
console.log(`Drafts and published documents untouched: ${untouched}.`)

// --- Clean up: archive, then delete.
for (const actionType of ['sanity.action.release.archive', 'sanity.action.release.delete']) {
  try {
    await post([{actionType, releaseId: RELEASE}])
    console.log(`${actionType.replace('sanity.action.', '')}: ok`)
  } catch (error) {
    console.log(
      `${actionType.replace('sanity.action.', '')}: FAILED ${error instanceof Error ? error.message : String(error)}`,
    )
  }
}
const leftover = await client.fetch<string[]>(
  `*[_id in $ids || _id == $release]._id`,
  {ids: versionIds, release: `_.releases.${RELEASE}`},
  {perspective: 'raw'},
)
console.log(`Left after cleanup: ${leftover.length === 0 ? 'nothing' : leftover.join(', ')}`)
