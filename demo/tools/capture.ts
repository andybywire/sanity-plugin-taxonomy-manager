/**
 * Saves what a package's `first-run` and `reviewed` states need and its files don't have: AutoTag's
 * scores from `demo`, and the ids of the photographs `demo:photos` uploaded there.
 *
 *   pnpm demo:capture <package>   write results/autotag-records.ndjson, and photo-assets.json if it
 *                                 has photographs
 *
 * Run it after a first run you're happy with, once `demo:compare` has written `first-run.json`: the
 * scores have to be that run's, or it stops. Pins, blocks, and what AutoTag remembers of drafts and
 * releases are left out (`./states`). Reads `demo`, writes nothing to it, and spends no search.
 */
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

import {getCliClient} from 'sanity/cli'

import {recordId} from '../../src/core/autoTag/records'
import {DEMO_DATASET, demoPackages} from '../registry.ts'
import type {ImportDocument} from './manifest.ts'
import {SOURCE, type PhotoAsset, type Photos} from './photos-plan.ts'
import {savedRecord} from './states.ts'

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}
const [name] = process.argv.slice(2).filter((arg) => arg !== '--')
const target =
  demoPackages.find((known) => known.name === name) ??
  fail(`Name a package: ${demoPackages.map((known) => known.name).join(', ')}`)
const folder = fileURLToPath(new URL(`../packages/${target.name}`, import.meta.url))

const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({
  dataset: DEMO_DATASET,
  perspective: 'raw',
  useCdn: false,
})
if (!client.config().token) fail('Not signed in, so scores can’t be read. Run sanity login.')

const concepts = readFileSync(join(folder, 'states', 'untagged.ndjson'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as ImportDocument)
  .filter(({_type}) => _type === 'skosConcept')
const records = await client.fetch<ImportDocument[]>('*[_id in $ids] | order(_id)', {
  ids: [...target.schemes, ...concepts.map(({_id}) => ({id: _id}))].map(({id}) => recordId(id)),
})

const firstRun = join(folder, 'results', 'first-run.json')
if (!existsSync(firstRun)) fail(`No results/first-run.json yet. Run pnpm demo:compare ${name}.`)
const {ranAt} = JSON.parse(readFileSync(firstRun, 'utf8')) as {ranAt: string}
const runs = target.schemes.map(
  ({id, title}) =>
    (records.find(({_id}) => _id === recordId(id))?.lastRun?.at as string | undefined) ??
    fail(`${title} has never been run.`),
)
const [earliest] = runs.sort()
if (earliest !== ranAt)
  fail(`These scores are from a run at ${earliest}, and first-run.json is from ${ranAt}.`)

const marks = records.flatMap((record) => record.marks ?? []).length
writeFileSync(
  join(folder, 'results', 'autotag-records.ndjson'),
  records.map((record) => JSON.stringify(savedRecord(record)) + '\n').join(''),
)
console.log(
  `Wrote ${name}/results/autotag-records.ndjson: ${records.length} records` +
    (marks > 0 ? `, without ${marks} pin(s) and block(s) made by hand` : ''),
)

const photosFile = join(folder, 'photos.json')
if (existsSync(photosFile)) {
  const files = new Set(
    Object.values(JSON.parse(readFileSync(photosFile, 'utf8')) as Photos).map(({file}) => file),
  )
  const assets = await client.fetch<PhotoAsset[]>(
    '*[_type == "sanity.imageAsset" && source.name == $source]{_id, source} | order(source.id)',
    {source: SOURCE},
  )
  const ours = assets.flatMap(({_id, source}) =>
    source?.id && files.has(source.id) ? [[source.id, _id] as const] : [],
  )
  writeFileSync(
    join(folder, 'photo-assets.json'),
    `${JSON.stringify(Object.fromEntries(ours), null, 2)}\n`,
  )
  console.log(`Wrote ${name}/photo-assets.json: ${ours.length} photographs`)
}
