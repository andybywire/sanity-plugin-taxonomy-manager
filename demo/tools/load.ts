/**
 * Puts a demo package in the `demo` dataset, in one of its states (`./states`), replacing whatever
 * of its own is there: edits, drafts, tags, AutoTag's records, and anything made by hand.
 *
 *   pnpm demo:load <package> [state]         say what it would delete and import; write nothing
 *   pnpm demo:load <package> [state] --run   do it. The deletion can't be undone
 *
 * The state is `untagged` unless given, or `first-run` or `reviewed`. Those two are made here, from
 * the untagged file, AutoTag's saved scores (`./capture`), and the tags: AutoTag's own from
 * `results/first-run.json`, or the reviewed ones. Git ignores the files they're written to, since
 * everything in them comes from others. Other packages, uploaded images and documents that belong
 * to no package are left alone (`./reset`). It writes to no dataset but `demo`, and spends no
 * semantic search.
 */
import {spawnSync} from 'node:child_process'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

import {getCliClient} from 'sanity/cli'

import {demoProjection} from '../projection.ts'
import {DEMO_DATASET, demoPackages} from '../registry.ts'
import {divided, reviewedTags} from './intended.ts'
import type {DemoManifest, ImportDocument} from './manifest.ts'
import {DATASET_ROWS_QUERY, planReset, publishedId, type DatasetRow} from './reset.ts'
import {assetsOf, STATES, taggedState, type State, type Tags} from './states.ts'
import {packageTags} from './tag-fields.ts'

const PROJECT = 'zw90ihi2'

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}
const pathOf = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

/** `3 travelGuide (1 draft), 2 skosConcept`, for a list of documents. */
const tally = (rows: readonly {_id: string; _type: string}[]) => {
  const types = new Map<string, {all: number; drafts: number}>()
  for (const {_id, _type} of rows) {
    const count = types.get(_type) ?? {all: 0, drafts: 0}
    count.all += 1
    if (_id !== publishedId(_id)) count.drafts += 1
    types.set(_type, count)
  }
  return [...types]
    .map(([type, {all, drafts}]) => `${all} ${type}${drafts ? ` (${drafts} unpublished)` : ''}`)
    .join(', ')
}

const {values: flags, positionals} = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  allowPositionals: true,
  options: {run: {type: 'boolean'}},
})
const [name, state = 'untagged'] = positionals
const target =
  demoPackages.find((known) => known.name === name) ??
  fail(`Name a package: ${demoPackages.map((known) => known.name).join(', ')}`)
if (!STATES.includes(state as State)) fail(`A state is one of ${STATES.join(', ')}, not "${state}"`)

// --- What would be imported ------------------------------------------------------------------

const folder = pathOf(`../packages/${target.name}`)
const current = spawnSync('node', [pathOf('./build.ts'), target.name, '--check'], {
  encoding: 'utf8',
})
if (current.status !== 0) fail(current.stderr.trim())
const readLines = (path: string) =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ImportDocument)
const file = join(folder, 'states', `${state}.ndjson`)
const incoming =
  state === 'untagged' ? readLines(file) : await tagged(state as Exclude<State, 'untagged'>)

/** The package with AutoTag's tags or the reviewed ones, and its scores, written to its file. */
async function tagged(as: Exclude<State, 'untagged'>): Promise<ImportDocument[]> {
  const {manifest} = (await import(join(folder, 'manifest.ts'))) as {manifest: DemoManifest}
  const [firstRun, recorded] = ['first-run.json', 'autotag-records.ndjson'].map((name) =>
    join(folder, 'results', name),
  )
  for (const path of [firstRun, recorded])
    if (!existsSync(path))
      fail(`${path} isn't there. Run AutoTag, then pnpm demo:compare and pnpm demo:capture.`)
  const imported = readLines(join(folder, 'states', 'untagged.ndjson'))
  const {fields, concepts} = packageTags(target, imported)
  const {documents: run} = JSON.parse(readFileSync(firstRun, 'utf8')) as {
    documents: Record<string, {given: Tags}>
  }
  const intended = reviewedTags(folder, manifest)
  const names = (type: string) => fields[type].map((field) => field.name)
  const made = taggedState(
    imported,
    fields,
    concepts,
    as === 'first-run'
      ? (key) => run[key]?.given ?? null
      : (key, {_type}) => divided(intended.get(key), names(_type)),
    readLines(recorded),
  )
  // What AutoTag gave always fits. A writer's tag may not, and is left out as `demo:update` does.
  const problems = [...made.problems, ...(as === 'first-run' ? made.left : [])]
  if (problems.length > 0)
    fail(
      `${target.name} can't be made as "${as}":\n` +
        problems
          .slice(0, 10)
          .map((problem) => `  ${problem}`)
          .join('\n') +
        (problems.length > 10 ? `\n  and ${problems.length - 10} more` : ''),
    )
  if (made.left.length > 0)
    console.log(`${made.left.length} tag(s) don't fit their field, and are left out`)
  writeFileSync(file, made.documents.map((document) => JSON.stringify(document) + '\n').join(''))
  return made.documents
}

// --- What would be deleted -------------------------------------------------------------------

const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({
  dataset: DEMO_DATASET,
  perspective: 'raw',
  useCdn: false,
})
if (client.config().projectId !== PROJECT) fail(`This isn't project ${PROJECT}.`)
if (!client.config().token) fail('Not signed in, so drafts would be missed. Run sanity login.')

const rows = await client.fetch<DatasetRow[]>(DATASET_ROWS_QUERY)
const {content, taxonomy, unowned} = planReset(target, demoPackages, rows)
const deleting = [...content, ...taxonomy]

/** A document outside the package that refers to one in it would make Sanity refuse the deletion. */
const holding = deleting.length
  ? await client.fetch<{_id: string; _type: string}[]>(
      '*[references($targets) && !(_id in $deleting)]{_id, _type}',
      {
        targets: [...new Set(deleting.map(({_id}) => publishedId(_id)))],
        deleting: deleting.map(({_id}) => _id),
      },
    )
  : []

/** Uploaded files stay through a load, so one that isn't there would fail the import. */
const assets = assetsOf(incoming)
const uploaded = new Set(await client.fetch<string[]>('*[_id in $assets]._id', {assets}))
const absent = assets.filter((id) => !uploaded.has(id))

const embeddings = await client
  .request<{enabled?: boolean; projection?: string}>({
    url: `/datasets/${DEMO_DATASET}/settings/embeddings`,
  })
  .catch(() => null)
const bare = (projection = '') => projection.replace(/\s+/g, '')
const embedded = !embeddings
  ? "can't be read"
  : !embeddings.enabled
    ? 'off, so AutoTag has nothing to match with'
    : bare(embeddings.projection) === bare(demoProjection())
      ? 'on, with the demo projection'
      : "on, but with another projection than the packages'"

console.log(`${target.title}: ${state}, to ${PROJECT}/${DEMO_DATASET}\n`)
console.log(`  Deletes  ${deleting.length ? tally(deleting) : 'nothing: none of it is there'}`)
console.log(`  Imports  ${tally(incoming)}`)
console.log(`  Leaves   ${rows.length - deleting.length} other documents`)
if (unowned.length) console.log(`           of which no package owns ${tally(unowned)}`)
console.log(`  Embeddings are ${embedded}`)

if (holding.length)
  fail(
    `\nCan't delete: ${holding.length} document(s) outside the package refer to it:\n` +
      holding.map(({_id, _type}) => `  ${_type} ${_id}`).join('\n'),
  )
if (absent.length)
  fail(`\n${absent.length} photograph(s) aren't uploaded: ${absent.slice(0, 3).join(', ')}`)
if (!flags.run) {
  console.log(
    '\nNothing was written to the dataset. Add --run to do it; the deletion can’t be undone.',
  )
  process.exit(0)
}

// --- Do it -----------------------------------------------------------------------------------

// Each list in one transaction, since its documents refer to each other.
for (const list of [content, taxonomy]) {
  if (list.length === 0) continue
  await client.mutate(
    list.map(({_id}) => ({delete: {id: _id}})),
    {returnDocuments: false, visibility: 'sync'},
  )
}
console.log(`\nDeleted ${deleting.length}. Importing…`)

const imported = spawnSync(
  'pnpm',
  ['exec', 'sanity', 'datasets', 'import', file, '--dataset', DEMO_DATASET, '--replace'],
  {cwd: pathOf('../../studio'), stdio: 'inherit'},
)
if (imported.status !== 0)
  fail(`The import failed, so ${target.name} is missing or incomplete. Run this again.`)

const after = planReset(target, demoPackages, await client.fetch<DatasetRow[]>(DATASET_ROWS_QUERY))
const there = new Set([...after.content, ...after.taxonomy].map(({_id}) => _id))
const missing = incoming.filter(({_id}) => !there.has(_id))
if (missing.length || there.size !== incoming.length)
  fail(`Expected ${incoming.length} documents and found ${there.size}: ${missing.length} missing.`)
console.log(
  `${target.title} is loaded: ${there.size} documents. Sanity embeds them in the background, ` +
    'usually within a minute or so; wait before finding matches.',
)
