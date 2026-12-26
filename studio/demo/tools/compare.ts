/**
 * Compares a demo package's AutoTag run with the tags its documents were written to have.
 *
 *   pnpm demo:compare <package>                print the comparison, and write results/first-run.json
 *   pnpm demo:compare <package> --check        print it, and write nothing
 *   pnpm demo:compare <package> --save <file>  also keep everything it read, to work from offline
 *
 * The tags come from the stored scores, by the plugin's own selection code at its default settings.
 * Where the run was staged or published, the settings it was staged under must give the tags the
 * documents hold, or it stops: that a run can be reproduced is what makes any other figure worth
 * reading. Reads `demo` and nothing
 * else, writes nothing to it, and spends no semantic search.
 */
import {spawnSync} from 'node:child_process'
import {existsSync, mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

import {createSchema, type SchemaTypeDefinition} from 'sanity'
import {getCliClient} from 'sanity/cli'

import {schemeFields, type SchemaTypeLike} from '../../../src/core/autoTag/fields'
import {recordId, type ConceptRecord, type SchemeRecord} from '../../../src/core/autoTag/records'
import {
  runConceptsFrom,
  runDocumentsFrom,
  runDocumentsQuery,
  SCHEME_CONCEPTS_QUERY,
  type RunDocumentRow,
  type SchemeConceptsResult,
} from '../../../src/core/autoTag/runQueries'
import {runSpecs} from '../../../src/core/autoTag/status'
import {demoProjection} from '../projection.ts'
import {DEMO_DATASET, demoPackages} from '../registry.ts'
import {demoTypes} from '../workspaces'
import {intendedFor, intendedTags} from './intended.ts'
import type {DemoManifest} from './manifest.ts'
import {range, summarize, summarizeConcepts, type FieldResult, type Share} from './measure.ts'
import {
  disagreements,
  fieldOffers,
  givenTags,
  stagedSettings,
  whatsMissing,
  workOutTags,
  type StoredRun,
} from './stored-run.ts'

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}

const {values: flags, positionals} = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  allowPositionals: true,
  options: {check: {type: 'boolean'}, save: {type: 'string'}},
})
const [name] = positionals
const target =
  demoPackages.find((known) => known.name === name) ??
  fail(`Name a package: ${demoPackages.map((known) => known.name).join(', ')}`)
const folder = fileURLToPath(new URL(`../packages/${target.name}`, import.meta.url))
const {manifest} = (await import(join(folder, 'manifest.ts'))) as {manifest: DemoManifest}

// --- Read the run ----------------------------------------------------------------------------

const client = getCliClient({apiVersion: '2025-02-19'}).withConfig({
  dataset: DEMO_DATASET,
  useCdn: false,
})
if (!client.config().token)
  fail('Not signed in, so scores and drafts can’t be read. Run sanity login.')

const {projection} = await client.request<{projection?: string}>({
  url: `/datasets/${DEMO_DATASET}/settings/embeddings`,
})
const schema = createSchema({
  name: 'demo',
  types: [
    ...(demoTypes(target.name) as SchemaTypeDefinition[]),
    // What the tag fields refer to. The plugin's own type brings its interface with it.
    {name: 'skosConcept', type: 'document', fields: [{name: 'prefLabel', type: 'string'}]},
  ],
})
const types = schema.getTypeNames().map((type) => schema.get(type) as unknown as SchemaTypeLike)

const runs = await Promise.all(
  target.schemes.map(async (scheme): Promise<StoredRun> => {
    const specs = runSpecs(schemeFields(types, scheme.schemeId))
    const read = runDocumentsQuery(specs, projection ?? demoProjection())
    const [found, rows] = await Promise.all([
      // AutoTag matches on published concepts only (#289), and the panel reads documents as drafts.
      client.fetch<SchemeConceptsResult>(
        SCHEME_CONCEPTS_QUERY,
        {scheme: scheme.id},
        {perspective: 'published'},
      ),
      client.fetch<RunDocumentRow[]>(read.query, read.params, {perspective: 'drafts'}),
    ])
    const concepts = runConceptsFrom(found)
    const {records, schemeRecord} = await client.fetch<{
      records: ConceptRecord[]
      schemeRecord: SchemeRecord
    }>(
      '{"records": *[_id in $concepts], "schemeRecord": *[_id == $scheme][0]}',
      {concepts: concepts.map(({id}) => recordId(id)), scheme: recordId(scheme.id)},
      {perspective: 'raw'},
    )
    const documents = runDocumentsFrom(rows, specs, projection ?? demoProjection())
    return {scheme, specs, concepts, documents, records, schemeRecord}
  }),
)
/** Each document's name here, `<type>/<slug>`, by its id. */
const keys = new Map(
  (
    await client.fetch<{_id: string; _type: string; slug: string}[]>(
      '*[_type in $types]{_id, _type, "slug": coalesce(slug.current, store.slug.current)}',
      {types: target.types.map((type) => type.name)},
      {perspective: 'drafts'},
    )
  ).map(({_id, _type, slug}) => [_id, `${_type}/${slug}`]),
)
if (flags.save) writeFileSync(flags.save, JSON.stringify({runs, keys: Object.fromEntries(keys)}))

const missing = runs.map(whatsMissing).filter((problem) => problem !== null)
if (missing.length > 0) fail(missing.join('\n'))

// --- Work out its tags, and check them -------------------------------------------------------

const intended = intendedTags(folder, manifest)
const judged: FieldResult[] = []
const documents = new Map<
  string,
  {
    intended: Record<string, string[]> | null
    given: Record<string, string[]>
    scores: Record<string, Record<string, number>>
  }
>()
const differing: string[] = []
let held = 0
const worked = runs.map((run) => {
  const out = workOutTags(run)
  const labels = new Map(run.concepts.map(({id, prefLabel}) => [id, prefLabel]))
  const label = (id: string) => labels.get(id) ?? id
  const list = (ids: readonly string[]) => ids.map(label).join(', ') || 'nothing'
  const found = disagreements(run, workOutTags(run, stagedSettings(run)))
  held += found.held
  for (const {document, field, holds, workedOut} of found.fields)
    differing.push(
      `  ${keys.get(document)} ${field}: holds ${list(holds)}; worked out ${list(workedOut)}`,
    )
  const offers = new Map(
    run.specs.map((spec) => {
      const ids = fieldOffers(run, spec)
      return [`${spec.documentType}/${spec.field}`, ids && new Set([...ids].map(label))]
    }),
  )
  for (const document of run.documents) {
    const key = keys.get(document.id) ?? document.id
    const entry = documents.get(key) ?? {intended: null, given: {}, scores: {}}
    documents.set(key, entry)
    const inputs = out.outcome.fields.get(document.id)
    const kept = new Map<string, number>()
    for (const {field} of document.fields) {
      const given = givenTags(out, document.id, field)
      const ranked = [...(inputs?.get(field)?.candidates ?? [])].sort((a, b) => b.score - a.score)
      for (const {concept, score} of ranked) kept.set(label(concept), score)
      entry.given[field] = given.map(({concept}) => label(concept))
      const wanted = intendedFor(intended.get(key), field, offers.get(`${document.type}/${field}`))
      if (!wanted) continue
      entry.intended = {...entry.intended, [field]: wanted}
      judged.push({
        document: key,
        type: document.type,
        field,
        intended: wanted,
        given: given.map(({concept, tier}) => ({label: label(concept), tier})),
        scores: new Map(ranked.map(({concept, score}) => [label(concept), score])),
      })
    }
    entry.scores[run.scheme.title] = Object.fromEntries(
      [...kept].sort((a, b) => b[1] - a[1]).map(([l, score]) => [l, Number(score.toFixed(3))]),
    )
  }
  return {run, out}
})
const fields = runs.flatMap(({documents: all}) => all.flatMap((document) => document.fields)).length
if (held > 0 && differing.length > 0)
  fail(
    `${differing.length} of ${fields} fields hold other tags than their stored scores give:\n` +
      differing.slice(0, 20).join('\n'),
  )
const loaded = new Set(keys.values())
const absent = [...intended.keys()].filter((key) => !loaded.has(key))
if (absent.length > 0) fail(`Not in ${DEMO_DATASET}: ${absent.slice(0, 5).join(', ')}`)

// --- Say how it did --------------------------------------------------------------------------

const percent = (value: number | null) => (value === null ? '–' : `${Math.round(value * 100)}%`)
const outOf = ({count, of}: Share) => (of === 0 ? '–' : `${count} of ${of}`)
const between = (results: readonly FieldResult[], figure: 'precision' | 'recall') => {
  const found = range(results, (drawn) => summarize(drawn)[figure])
  return found ? ` (${percent(found[0])} to ${percent(found[1])})` : ''
}
const row = (title: string, results: readonly FieldResult[]) => {
  const s = summarize(results)
  return [
    title,
    s.documents,
    s.intended,
    s.given,
    s.both,
    percent(s.precision) + between(results, 'precision'),
    percent(s.recall) + between(results, 'recall'),
    outOf(s.tiers.strong),
    outOf(s.tiers.good),
    outOf(s.tiers.minimum),
    outOf(s.best),
    outOf(s.empty),
  ]
}

console.log(`${target.title}: ${fields} fields of ${documents.size} documents`)
console.log(
  held > 0
    ? 'Every field holds exactly the tags its stored scores give, at the settings it was staged under.'
    : 'Not staged: no field holds a tag, so these are worked out from the stored scores.',
)
for (const {run, out} of worked) {
  const {calibration, lastRun} = run.schemeRecord
  console.log(
    `  ${run.scheme.title}: ${lastRun?.spent} searches, floor ${calibration?.floor}, ` +
      `strong from ${out.thresholds.strong.toFixed(3)}, good from ${out.thresholds.good.toFixed(3)}`,
  )
}
const [{settings}] = worked.map(({out}) => out)
const described = `${settings.precision}, ${settings.matches}, min ${settings.min}, max ${settings.max}`
console.log(`  Below, the tags the default settings give: ${described}`)
const table = (header: string[], rows: (string | number)[][]) =>
  [header, header.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n')

const byField = [...Map.groupBy(judged, ({type, field}) => `${type}: ${field}`)]
console.log(
  `\n${table(
    [
      'Field',
      'Documents',
      'Intended',
      'Given',
      'Both',
      'Precision',
      'Recall',
      'Strong tags intended',
      'Good',
      'Minimum',
      'Best match intended',
      'Meant to be empty, but tagged',
    ],
    [
      ...byField.map(([title, results]) => row(title, results)),
      ...(byField.length > 1 ? [row('**All**', judged)] : []),
    ],
  )}`,
)

for (const {run} of worked) {
  const names = new Set(run.specs.map(({documentType, field}) => `${documentType}/${field}`))
  const results = judged.filter(({type, field}) => names.has(`${type}/${field}`))
  const candidates = new Set(
    run.records.filter(({self}) => self !== null).map(({concept}) => concept),
  )
  const concepts = summarizeConcepts(
    results,
    run.concepts.filter(({id}) => candidates.has(id)).map(({id, prefLabel}) => prefLabel ?? id),
  )
  const top = (by: (concept: (typeof concepts)[number]) => number) =>
    concepts
      .filter((concept) => by(concept) > 0)
      .sort((a, b) => by(b) - by(a))
      .slice(0, 8)
      .map((concept) => `${concept.label} ${by(concept)}`)
      .join(', ') || 'none'
  const separated = concepts.filter(({separation}) => separation !== null)
  const mean = separated.reduce((sum, c) => sum + (c.separation ?? 0), 0) / separated.length
  const weakest = [...separated].sort((a, b) => (a.separation ?? 0) - (b.separation ?? 0))
  console.log(`\n${run.scheme.title}`)
  console.log(`  Given but not intended: ${top(({given, both}) => given - both)}`)
  console.log(`  Intended but not given: ${top(({intended: meant, both}) => meant - both)}`)
  console.log(
    `  Separation: ${mean.toFixed(2)} on average; weakest ${weakest
      .slice(0, 5)
      .map(({label, separation}) => `${label} ${separation?.toFixed(2)}`)
      .join(', ')}`,
  )
}

// --- Keep it ---------------------------------------------------------------------------------

if (!flags.check) {
  const results = join(folder, 'results')
  if (!existsSync(results)) mkdirSync(results)
  const file = join(results, 'first-run.json')
  const kept = {
    ranAt: runs.map(({schemeRecord}) => schemeRecord.lastRun?.at ?? '').sort()[0],
    settings: `default: ${described}`,
    tags: `worked out from the stored scores${held > 0 ? '' : ': never staged'}`,
    schemes: Object.fromEntries(
      worked.map(({run, out}) => [
        run.scheme.title,
        {
          searches: run.schemeRecord.lastRun?.spent,
          floor: run.schemeRecord.calibration?.floor,
          strong: Number(out.thresholds.strong.toFixed(4)),
          good: Number(out.thresholds.good.toFixed(4)),
        },
      ]),
    ),
    documents: Object.fromEntries([...documents].sort(([a], [b]) => (a < b ? -1 : 1))),
  }
  writeFileSync(file, `${JSON.stringify(kept, null, 2)}\n`)
  // As the commit hook would leave it, so comparing again shows only what changed.
  spawnSync('pnpm', ['exec', 'prettier', '--write', file], {cwd: join(folder, '../../../..')})
  console.log(`\nWrote packages/${target.name}/results/first-run.json`)
}
