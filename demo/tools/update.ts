/**
 * Brings a package's documents in `demo` up to its files, in place: the labels, relations and
 * outside links of its concepts, and the tags its documents were written to have. Unlike a load,
 * it deletes nothing, so AutoTag's stored scores stay.
 *
 *   pnpm demo:update <package>                       say what it would change; write nothing
 *   pnpm demo:update <package> --save <folder>       also save the documents as they are, and an undo
 *   pnpm demo:update <package> --save <folder> --run save both, then do it, and read it all back
 *   pnpm demo:update <package> --undo <file>         say what undoing would change
 *   pnpm demo:update <package> --undo <file> --run   undo it
 *
 * It only adds, only to published documents, and only the fields it names. Anything that isn't as
 * the import left it stops the whole update (`./update-plan`). All the changes go in one
 * transaction, each refused if its document has changed since it was read: they all land, or none.
 * It spends no semantic search.
 */
import {spawnSync} from 'node:child_process'
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

import {createSchema, type SchemaTypeDefinition} from 'sanity'
import {getCliClient} from 'sanity/cli'

import {schemeFields, type SchemaTypeLike} from '../../src/core/autoTag/fields'
import {runSpecs} from '../../src/core/autoTag/status'
import {DEMO_DATASET, demoPackages} from '../registry.ts'
import {demoTypes} from '../workspaces'
import {intendedTags, TOGETHER} from './intended.ts'
import type {DemoManifest, ImportDocument} from './manifest.ts'
import {publishedId} from './reset.ts'
import {
  patchOf,
  planUndo,
  planUpdate,
  tagValues,
  type Change,
  type StoredDocument,
  type TagField,
} from './update-plan.ts'

const PROJECT = 'zw90ihi2'
const CONCEPT_FIELDS = ['altLabel', 'hiddenLabel', 'related', 'exactMatch']

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}
const list = (lines: readonly string[]) => lines.map((line) => `  ${line}`).join('\n')

const {values: flags, positionals} = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  allowPositionals: true,
  options: {run: {type: 'boolean'}, save: {type: 'string'}, undo: {type: 'string'}},
})
const [name] = positionals
const target =
  demoPackages.find((known) => known.name === name) ??
  fail(`Name a package: ${demoPackages.map((known) => known.name).join(', ')}`)
if (flags.run && !flags.save && !flags.undo)
  fail('Name a folder with --save: nothing is written before the originals are kept.')

const folder = fileURLToPath(new URL(`../packages/${target.name}`, import.meta.url))
const {manifest} = (await import(join(folder, 'manifest.ts'))) as {manifest: DemoManifest}

// --- What the files say ----------------------------------------------------------------------

const build = fileURLToPath(new URL('./build.ts', import.meta.url))
const current = spawnSync('node', [build, target.name, '--check'], {encoding: 'utf8'})
if (current.status !== 0) fail(current.stderr.trim())
const imported = readFileSync(join(folder, 'states', 'untagged.ndjson'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as ImportDocument)

const schema = createSchema({
  name: 'demo',
  types: [
    ...(demoTypes(target.name) as SchemaTypeDefinition[]),
    {name: 'skosConcept', type: 'document', fields: [{name: 'prefLabel', type: 'string'}]},
  ],
})
const types = schema.getTypeNames().map((type) => schema.get(type) as unknown as SchemaTypeLike)
const specs = target.schemes.flatMap(({schemeId}) => runSpecs(schemeFields(types, schemeId)))

const conceptsByLabel = new Map(
  imported
    .filter(({_type}) => _type === 'skosConcept')
    .map(({_id, prefLabel, conceptId}) => [prefLabel as string, {id: _id, conceptId}]),
)
const intended = intendedTags(folder, manifest)
if ([...intended.values()].some((intent) => TOGETHER in intent))
  fail(`${target.title} plans its fields' tags together, which this can't divide between them.`)

const fields: Record<string, readonly string[]> = {skosConcept: CONCEPT_FIELDS}
const left: string[] = []
const wanted = imported
  .filter(({_type}) => _type === 'skosConcept' || specs.some((spec) => spec.documentType === _type))
  .map((document): ImportDocument => {
    if (document._type === 'skosConcept') return document
    const tagFields = specs
      .filter((spec) => spec.documentType === document._type)
      .map(({field, kind, limit}): TagField => ({
        name: field,
        max: kind === 'reference' ? 'one' : (limit ?? Infinity),
      }))
    fields[document._type] = tagFields.map((field) => field.name)
    const key = `${document._type}/${document.slug.current}`
    const read = tagValues(key, intended.get(key) ?? {}, tagFields, conceptsByLabel)
    left.push(...read.left)
    return {...document, ...read.values}
  })

// --- What the dataset has --------------------------------------------------------------------

const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({
  dataset: DEMO_DATASET,
  perspective: 'raw',
  useCdn: false,
})
if (client.config().projectId !== PROJECT) fail(`This isn't project ${PROJECT}.`)
if (!client.config().token) fail('Not signed in, so drafts would be missed. Run sanity login.')

const ours = new Set(wanted.map(({_id}) => _id))
const read = async () =>
  (await client.fetch<StoredDocument[]>('*[_type in $types]', {types: Object.keys(fields)})).filter(
    ({_id}) => ours.has(publishedId(_id)),
  )
const stored = await read()

const undoing = flags.undo ? (JSON.parse(readFileSync(flags.undo, 'utf8')) as Change[]) : null
const {changes, problems} = undoing ? planUndo(undoing, stored) : planUpdate(wanted, stored, fields)
if (changes.some(({id}) => !ours.has(id))) fail('A change is for a document outside the package.')

// --- Say what it would do --------------------------------------------------------------------

const counts = new Map<string, number>()
for (const {set} of changes)
  for (const field of Object.keys(set)) counts.set(field, (counts.get(field) ?? 0) + 1)
console.log(`${target.title}: ${undoing ? 'undo' : 'update'} in ${PROJECT}/${DEMO_DATASET}\n`)
console.log(`  Reads    ${stored.length} documents, of ${wanted.length} in the files`)
console.log(`  Changes  ${changes.length} documents`)
for (const [field, count] of counts) console.log(`           ${field} on ${count}`)
if (left.length > 0)
  console.log(`\n${left.length} tag(s) don't fit, and are left out:\n${list(left)}`)
if (problems.length > 0)
  fail(`\nNothing was written. ${problems.length} thing(s) aren't as expected:\n${list(problems)}`)

// --- Keep the originals ----------------------------------------------------------------------

if (flags.save && !undoing) {
  mkdirSync(flags.save, {recursive: true})
  const [originals, undo] = ['originals.ndjson', 'undo.json'].map((file) => join(flags.save!, file))
  for (const file of [originals, undo])
    if (existsSync(file)) fail(`\n${file} is there already. Name another folder.`)
  const touched = new Set(changes.map(({id}) => id))
  const kept = stored.filter(({_id}) => touched.has(_id))
  writeFileSync(originals, kept.map((document) => JSON.stringify(document) + '\n').join(''))
  writeFileSync(undo, JSON.stringify(changes, null, 2))
  console.log(`\nSaved ${kept.length} originals and the undo to ${flags.save}`)
}
if (!flags.run) {
  console.log('\nNothing was written to the dataset. Add --run to do it.')
  process.exit(0)
}

// --- Do it, and read it back -----------------------------------------------------------------

if (changes.length > 0)
  await client.mutate(changes.map(patchOf), {returnDocuments: false, visibility: 'sync'})
const after = await read()
const again = undoing ? null : planUpdate(wanted, after, fields)
const revisions = new Map(after.map(({_id, _rev}) => [_id, _rev]))
const unchanged = changes.filter(({id, rev}) => revisions.get(id) === rev)
if (unchanged.length > 0 || (again && (again.changes.length > 0 || again.problems.length > 0)))
  fail(`Written, but it doesn't read back as the files have it:\n${list(again?.problems ?? [])}`)
console.log(`\nDone, and read back: ${changes.length} documents changed.`)
