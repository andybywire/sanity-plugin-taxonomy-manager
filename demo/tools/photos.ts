/**
 * Puts a package's photographs, listed in its `photos.json`, in the `demo` dataset: each is
 * downloaded from Wikimedia Commons, uploaded, and set as its document's image, with alternative
 * text, credit, license and a link to where it came from.
 *
 *   pnpm demo:photos <package>                       say what it would do; download and write nothing
 *   pnpm demo:photos <package> --save <folder> --run do it, keep an undo there, and read it all back
 *   pnpm demo:photos <package> --undo <file>         say what undoing would change
 *   pnpm demo:photos <package> --undo <file> --run   take the images off again
 *
 * Add `--except <slug>`, as often as needed, to leave a listed photograph out.
 *
 * A document that has any image already, or an unpublished copy, is left alone and named. The images
 * are set in one transaction, each refused if its document has changed since it was read. Uploads
 * come first and are found again by their Commons file, so a run that stops partway can be repeated,
 * and none is sent twice. An undo leaves the uploads there, for the same reason.
 *
 * Commons limits requests, so it makes one at a time, four seconds apart, and waits as long as it's
 * asked to: 45 photographs take about four minutes. It never writes AutoTag's records.
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as pause} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

import {getCliClient} from 'sanity/cli'

import {DEMO_DATASET, demoPackages} from '../registry.ts'
import type {ImportDocument} from './manifest.ts'
import {
  checkPhotos,
  downloader,
  imageOf,
  planPhotos,
  sameSize,
  SOURCE,
  type PhotoAsset,
  type Photos,
} from './photos-plan.ts'
import {publishedId} from './reset.ts'
import {mutationsOf, notLanded, planUndo, type Change, type StoredDocument} from './update-plan.ts'

const PROJECT = 'zw90ihi2'

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}
const list = (lines: readonly string[]) => lines.map((line) => `  ${line}`).join('\n')

const {values: flags, positionals} = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  allowPositionals: true,
  options: {
    run: {type: 'boolean'},
    save: {type: 'string'},
    undo: {type: 'string'},
    except: {type: 'string', multiple: true, default: []},
  },
})
const [name] = positionals
const target =
  demoPackages.find((known) => known.name === name) ??
  fail(`Name a package: ${demoPackages.map((known) => known.name).join(', ')}`)
if (flags.run && !flags.save && !flags.undo)
  fail('Name a folder with --save, where the undo is kept.')

// --- What the files say ----------------------------------------------------------------------

const folder = fileURLToPath(new URL(`../packages/${target.name}`, import.meta.url))
const file = join(folder, 'photos.json')
if (!existsSync(file)) fail(`${target.title} has no photos.json.`)
const photos = JSON.parse(readFileSync(file, 'utf8')) as Photos
const imported = readFileSync(join(folder, 'states', 'untagged.ndjson'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as ImportDocument)
/** The types with a photograph, each of whose documents should have one. */
const types = new Set(
  imported.filter(({slug}) => slug?.current in photos).map((document) => document._type),
)
const documents = imported.filter(({_type}) => types.has(_type))
const wrong = checkPhotos(photos, documents)
if (wrong.length > 0) fail(`photos.json needs fixing first:\n${list(wrong)}`)

// --- What the dataset has --------------------------------------------------------------------

const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({
  dataset: DEMO_DATASET,
  perspective: 'raw',
  useCdn: false,
})
if (client.config().projectId !== PROJECT) fail(`This isn't project ${PROJECT}.`)
if (!client.config().token) fail('Not signed in, so drafts would be missed. Run sanity login.')

const ours = new Set(documents.map(({_id}) => _id))
const read = async () =>
  (await client.fetch<StoredDocument[]>('*[_type in $types]', {types: [...types]})).filter(
    ({_id}) => ours.has(publishedId(_id)),
  )
const stored = await read()

/** Sets the images, or takes them off, in one transaction, and reads the documents back. */
async function write(changes: readonly Change[]) {
  if (changes.length > 0)
    await client.mutate(
      changes.flatMap<object>(mutationsOf) as Parameters<typeof client.mutate>[0],
      {returnDocuments: false, visibility: 'sync'},
    )
  const missed = notLanded(changes, await read())
  if (missed.length > 0) fail(`Written, but it doesn't read back as it should:\n${list(missed)}`)
  console.log(`\nDone, and read back: ${changes.length} documents changed.`)
}

if (flags.undo) {
  const made = JSON.parse(readFileSync(flags.undo, 'utf8')) as Change[]
  if (made.some(({id}) => !ours.has(id))) fail('That undo is for documents outside the package.')
  const {changes, problems} = planUndo(made, stored)
  console.log(`${target.title}: undo photographs in ${PROJECT}/${DEMO_DATASET}\n`)
  console.log(`  Takes the image off ${changes.length} documents. The uploads stay.`)
  if (problems.length > 0) fail(`\nNothing was written:\n${list(problems)}`)
  if (flags.run) await write(changes as Change[])
  else console.log('\nNothing was written. Add --run to do it.')
  process.exit(0)
}

const assets = await client.fetch<PhotoAsset[]>(
  '*[_type == "sanity.imageAsset" && source.name == $source]{_id, source}',
  {source: SOURCE},
)
const unknown = flags.except.filter((slug) => !Object.hasOwn(photos, slug))
if (unknown.length > 0) fail(`Not in photos.json: ${unknown.join(', ')}`)
const plan = planPhotos(photos, documents, stored, assets)
const steps = plan.steps.filter(({slug}) => !flags.except.includes(slug))
const left = [...plan.left, ...flags.except.map((slug) => ({slug, why: 'left out with --except'}))]
const fetching = steps.filter(({asset}) => !asset)

// --- Say what it would do --------------------------------------------------------------------

console.log(`${target.title}: photographs to ${PROJECT}/${DEMO_DATASET}\n`)
console.log(`  Lists     ${Object.keys(photos).length}, for ${documents.length} documents`)
console.log(`  Downloads ${fetching.length} from Wikimedia Commons, and uploads each`)
if (steps.length > fetching.length)
  console.log(`  Reuses    ${steps.length - fetching.length} uploaded by an earlier run`)
console.log(`  Sets      image on ${steps.length} documents`)
if (steps.length > 0)
  console.log(
    `\n${list(
      steps.map(
        ({slug, photo, asset}) =>
          `${slug}: ${photo.file.slice('File:'.length)}, ${photo.large.width} × ${photo.large.height}, ` +
          `${photo.author}, ${photo.license}${asset ? ' (uploaded already)' : ''}`,
      ),
    )}`,
  )
if (left.length > 0)
  console.log(`\n${left.length} left alone:\n${list(left.map(({slug, why}) => `${slug}: ${why}`))}`)
if (!flags.run) {
  console.log('\nNothing was downloaded or written. Add --save <folder> --run to do it.')
  process.exit(0)
}

// --- Do it, and read it back -----------------------------------------------------------------

const undo = join(flags.save!, 'undo.json')
if (existsSync(undo)) fail(`\n${undo} is there already. Name another folder.`)
mkdirSync(flags.save!, {recursive: true})

const download = downloader({
  fetch,
  pause,
  now: Date.now,
  waiting: (wait) => console.log(`  Commons asks for a wait of ${Math.round(wait / 1000)} seconds`),
})
const stopped = (error: unknown) =>
  fail(
    `${error instanceof Error ? error.message : error}.\nNo document was changed. Run this again to carry on.`,
  )

console.log('')
const changes: Change[] = []
for (const [index, {slug, id, rev, photo, asset}] of steps.entries()) {
  let ref = asset
  if (!ref) {
    const uploaded = await client.assets.upload('image', await download(photo).catch(stopped), {
      filename: photo.file.slice('File:'.length),
      creditLine: photo.author,
      source: {name: SOURCE, id: photo.file, url: photo.page},
    })
    const {width, height} = uploaded.metadata.dimensions
    if (!sameSize(photo.large, {width, height}))
      stopped(`${slug}: it's ${width} × ${height}, which isn't what photos.json says`)
    ref = uploaded._id
  }
  changes.push({id, rev, set: {image: imageOf(photo, ref)}, before: {image: null}})
  console.log(`  ${index + 1} of ${steps.length}: ${slug}`)
}
writeFileSync(undo, JSON.stringify(changes, null, 2))
console.log(`\nSaved the undo to ${undo}`)
await write(changes)
