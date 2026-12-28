/**
 * Brings a package's documents in `demo` up to its files, in place: the labels, relations and
 * outside links of its concepts, and the tags its documents were written to have. Unlike a load,
 * it deletes nothing, so AutoTag's stored scores stay.
 *
 *   pnpm demo:update <package>                       say what it would change; write nothing
 *   pnpm demo:update <package> --save <folder>       also save everything as it is, and an undo
 *   pnpm demo:update <package> --save <folder> --run save both, then do it, and read it all back
 *   pnpm demo:update <package> --undo <file>         say what undoing would change
 *   pnpm demo:update <package> --undo <file> --run   undo it
 *
 * Add `--replace-drafts` to the first three for a package whose AutoTag run is still in drafts.
 * It deletes each draft that holds only what AutoTag staged, in the same transaction. A document
 * whose draft holds anything else is left alone, and named.
 *
 * Otherwise it only adds, only to published documents, and only the fields it names. Anything that isn't as
 * the import left it stops the whole update (`./update-plan`). All the changes go in one
 * transaction, each refused if its document has changed since it was read: they all land, or none.
 * Without `--run`, Sanity is asked whether it would take them. It spends no semantic search, and
 * never writes AutoTag's own records.
 */
import {spawnSync} from 'node:child_process'
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

import {createSchema, type SchemaTypeDefinition} from 'sanity'
import {getCliClient} from 'sanity/cli'

import {branchMembers} from '../../src/core/autoTag/branch'
import {schemeFields, type SchemaTypeLike} from '../../src/core/autoTag/fields'
import {recordId, type SchemeRecord} from '../../src/core/autoTag/records'
import type {RunConcept} from '../../src/core/autoTag/run'
import {runSpecs} from '../../src/core/autoTag/status'
import {DEMO_DATASET, demoPackages} from '../registry.ts'
import {demoTypes} from '../workspaces'
import {intendedTags, TOGETHER} from './intended.ts'
import type {DemoManifest, ImportDocument} from './manifest.ts'
import {publishedId} from './reset.ts'
import {
  mutationsOf,
  notLanded,
  planDrafts,
  planUndo,
  planUpdate,
  tagValues,
  type Change,
  type DraftPlan,
  type Removal,
  type Step,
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
  options: {
    run: {type: 'boolean'},
    save: {type: 'string'},
    undo: {type: 'string'},
    'replace-drafts': {type: 'boolean'},
  },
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
const labels = new Map([...conceptsByLabel].map(([label, {id}]) => [id, label]))
const runConcepts = imported
  .filter(({_type}) => _type === 'skosConcept')
  .map((concept) => {
    const broader = (concept.broader as {_ref: string}[]).map(({_ref}) => _ref)
    return {id: concept._id, conceptId: concept.conceptId, broader, top: broader.length === 0}
  }) as unknown as RunConcept[]
/** The labels a field filtered to a branch takes, by the plugin's own rule. */
const offersOf = (branchId?: string) =>
  branchId
    ? new Set([...branchMembers(runConcepts, branchId)].map((id) => labels.get(id)!))
    : undefined
const intended = intendedTags(folder, manifest)
if ([...intended.values()].some((intent) => TOGETHER in intent))
  fail(`${target.title} plans its fields' tags together, which this can't divide between them.`)

const fields: Record<string, readonly string[]> = {skosConcept: CONCEPT_FIELDS}
const contentFields: Record<string, readonly string[]> = {}
const left: string[] = []
const wanted = imported
  .filter(({_type}) => _type === 'skosConcept' || specs.some((spec) => spec.documentType === _type))
  .map((document): ImportDocument => {
    if (document._type === 'skosConcept') return document
    const tagFields = specs
      .filter((spec) => spec.documentType === document._type)
      .map(({field, kind, limit, branchId}): TagField => ({
        name: field,
        max: kind === 'reference' ? 'one' : (limit ?? Infinity),
        offers: offersOf(branchId),
      }))
    fields[document._type] = contentFields[document._type] = tagFields.map((field) => field.name)
    // A Shopify product keeps its slug in `store`.
    const {current: slug} = document.slug ?? document.store.slug
    const key = `${document._type}/${slug}`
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

const undoing = flags.undo
  ? (JSON.parse(readFileSync(flags.undo, 'utf8')) as (Change | Removal)[])
  : null
if (undoing && flags['replace-drafts']) fail('An undo puts back the drafts its file holds.')

/** AutoTag's own records of the package: kept with the originals, and never written. */
const records =
  flags['replace-drafts'] || flags.save
    ? await client.fetch<StoredDocument[]>('*[_id in $ids]', {
        ids: [
          ...target.schemes.map(({id}) => recordId(id)),
          ...runConcepts.map(({id}) => recordId(id)),
        ],
      })
    : []
const staged = new Map(
  records.flatMap((record) =>
    ((record as unknown as SchemeRecord).drafted?.documents ?? []).map(
      ({document, rev, hadDraft}) => [document, {rev, hadDraft}] as const,
    ),
  ),
)
const {removals, left: alone}: DraftPlan = flags['replace-drafts']
  ? planDrafts(stored, contentFields, staged)
  : {removals: [], left: []}
const leftAlone = new Set(alone.map(({id}) => id))
const updated = wanted.filter(({_id}) => !leftAlone.has(_id))
const removed = new Set(removals.map(({id}) => id))
const kept = (documents: readonly StoredDocument[]) =>
  documents.filter(({_id}) => !leftAlone.has(publishedId(_id)))

const plan = undoing
  ? planUndo(undoing, stored)
  : planUpdate(
      updated,
      kept(stored).filter(({_id}) => !removed.has(_id)),
      fields,
    )
const {problems} = plan
const steps: Step[] = [...plan.changes, ...removals]
if (steps.some(({id}) => !ours.has(publishedId(id))))
  fail('A change is for a document outside the package.')

// --- Say what it would do --------------------------------------------------------------------

const counts = new Map<string, number>()
for (const step of plan.changes)
  for (const field of 'set' in step ? Object.keys(step.set) : [])
    counts.set(field, (counts.get(field) ?? 0) + 1)
const returned = plan.changes.filter((step) => 'restored' in step).length
const copies = stored.filter(({_id}) => publishedId(_id) !== _id).length
console.log(`${target.title}: ${undoing ? 'undo' : 'update'} in ${PROJECT}/${DEMO_DATASET}\n`)
console.log(
  `  Reads    ${stored.length - copies} documents, of ${wanted.length} in the files` +
    `${copies > 0 ? `, and ${copies} draft(s) of them` : ''}`,
)
console.log(`  Changes  ${plan.changes.length - returned} documents`)
for (const [field, count] of counts) console.log(`           ${field} on ${count}`)
if (removals.length > 0) console.log(`  Deletes  ${removals.length} drafts of AutoTag's`)
if (returned > 0) console.log(`  Restores ${returned} drafts`)
if (left.length > 0)
  console.log(`\n${left.length} tag(s) don't fit, and are left out:\n${list(left)}`)
if (alone.length > 0)
  console.log(
    `\n${alone.length} document(s) left alone:\n${list(alone.map(({id, why}) => `${id}: ${why}`))}`,
  )
if (problems.length > 0)
  fail(`\nNothing was written. ${problems.length} thing(s) aren't as expected:\n${list(problems)}`)

// --- Keep the originals ----------------------------------------------------------------------

if (flags.save && !undoing) {
  mkdirSync(flags.save, {recursive: true})
  const [originals, undo, recorded] = [
    'originals.ndjson',
    'undo.json',
    'autotag-records.ndjson',
  ].map((file) => join(flags.save!, file))
  for (const file of [originals, undo, recorded])
    if (existsSync(file)) fail(`\n${file} is there already. Name another folder.`)
  const ndjson = (documents: readonly StoredDocument[]) =>
    documents.map((document) => JSON.stringify(document) + '\n').join('')
  writeFileSync(originals, ndjson(stored))
  writeFileSync(recorded, ndjson(records))
  writeFileSync(undo, JSON.stringify(steps, null, 2))
  console.log(
    `\nSaved ${stored.length} originals, ${records.length} of AutoTag's records and the undo ` +
      `to ${flags.save}`,
  )
}
const mutations = steps.flatMap<object>(mutationsOf) as Parameters<typeof client.mutate>[0]
if (!flags.run) {
  if (steps.length > 0) {
    await client.mutate(mutations, {dryRun: true, returnDocuments: false})
    console.log('\nSanity would take them, in one transaction.')
  }
  console.log('\nNothing was written to the dataset. Add --run to do it.')
  process.exit(0)
}

// --- Do it, and read it back -----------------------------------------------------------------

if (steps.length > 0) await client.mutate(mutations, {returnDocuments: false, visibility: 'sync'})
const after = await read()
const again = undoing ? null : planUpdate(updated, kept(after), fields)
const wrong = [
  ...notLanded(steps, after),
  ...(again?.problems ?? []),
  ...(again?.changes ?? []).map(({id}) => `${id} still differs from the files`),
]
if (wrong.length > 0) fail(`Written, but it doesn't read back as it should:\n${list(wrong)}`)
console.log(`\nDone, and read back: ${steps.length} documents and drafts changed.`)
