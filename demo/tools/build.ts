/**
 * Builds a demo package's import file from its sources, and checks both.
 *
 *   pnpm demo:build <package>           write states/untagged.ndjson
 *   pnpm demo:build <package> --check   write nothing; exit 1 if it's out of date
 *   pnpm demo:build <package> --stats   also print how many documents intend each concept
 *   pnpm demo:build <package> --taxonomies   check only its taxonomies, before it has documents
 *
 * A package with a problem isn't written. Reads and writes files only: it never touches a dataset.
 */
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'

import {demoPackages} from '../registry.ts'
import {paragraphBlock, parseContent} from './content.ts'
import {themedProblems} from './intended.ts'
import type {DemoManifest, ImportDocument, ThemedRecords} from './manifest.ts'
import {imageOf, type Photos} from './photos-plan.ts'
import {sharedPhrases, type Text} from './phrases.ts'
import {buildTaxonomy} from './taxonomy.ts'
import {fieldValue} from './values.ts'

const {values: flags, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    check: {type: 'boolean'},
    stats: {type: 'boolean'},
    taxonomies: {type: 'boolean'},
  },
})
const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}

const [name] = positionals
const folder = join(import.meta.dirname, '..', 'packages', name ?? '')
if (!name || !demoPackages.some((known) => known.name === name))
  fail(`Name a package: ${demoPackages.map((known) => known.name).join(', ')}`)
if (!existsSync(join(folder, 'manifest.ts'))) fail(`${name} has no content yet.`)

const {manifest} = (await import(join(folder, 'manifest.ts'))) as {manifest: DemoManifest}
const {baseIri, schemes, types, idPrefix: packagePrefix} = manifest.package
const problems: string[] = []

// --- Taxonomies ------------------------------------------------------------------------------

const taxonomies = manifest.taxonomies.map(({file, schemeId, labelOnly = [], ...rest}) => {
  const scheme = schemes.find((known) => known.schemeId === schemeId)
  if (!scheme) return fail(`${file}: the registry has no scheme ${schemeId}`)
  const csv = readFileSync(join(folder, 'taxonomies', file), 'utf8')
  return buildTaxonomy({where: file, csv, scheme, baseIri, labelOnly, ...rest})
})
problems.push(...taxonomies.flatMap((taxonomy) => taxonomy.problems))
const labelsOf = new Map(
  manifest.taxonomies.map(({schemeId}, i) => [schemeId, new Set(taxonomies[i].labels)]),
)

if (flags.taxonomies) {
  if (problems.length > 0) fail(problems.join('\n'))
  for (const [i, {documents, candidates}] of taxonomies.entries())
    console.log(
      `${manifest.taxonomies[i].file}: ${documents.length - 1} concepts, ` +
        `${candidates.length} of them can be tags. No problems.`,
    )
  process.exit(0)
}

// --- Photographs -----------------------------------------------------------------------------

const readJson = (file: string) =>
  existsSync(join(folder, file)) ? JSON.parse(readFileSync(join(folder, file), 'utf8')) : {}
/** A package's photographs, and the upload in `demo` of each one it shows (`./capture`). */
const photos = readJson('photos.json') as Photos
const uploads = readJson('photo-assets.json') as Record<string, string>
/** The image of the document with this slug, if its photograph has been uploaded. */
const imageFor = (slug: string) => {
  const photo = photos[slug]
  const asset = photo && uploads[photo.file]
  return asset ? {image: imageOf(photo, asset)} : {}
}

// --- Content ---------------------------------------------------------------------------------

const pages = manifest.content.flatMap(
  ({
    folder: source,
    type,
    idPrefix,
    intent: plans,
    fields: kinds = {},
    thin = false,
    repeats = false,
    constants = {},
    expand = (document) => [document],
  }) => {
    if (!types.some((known) => known.name === type)) fail(`the registry has no type ${type}`)
    const from = join(folder, 'content', source)
    if (!existsSync(from)) return []
    return readdirSync(from)
      .filter((file) => file.endsWith('.md'))
      .sort()
      .map((file) => {
        const slug = file.slice(0, -'.md'.length)
        const where = `${source}/${file}`
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
          problems.push(`${where}: a file name must be lowercase words and hyphens`)
        const text = readFileSync(join(from, file), 'utf8')
        const {
          fields,
          intent,
          body,
          problems: found,
        } = parseContent(where, text, {
          intent: Object.keys(plans),
          fields: Object.keys(kinds),
          thin,
        })
        problems.push(...found)
        for (const [key, names] of Object.entries(intent))
          for (const label of names)
            if (!labelsOf.get(plans[key])?.has(label))
              problems.push(`${where}: ${key} names an unknown concept "${label}"`)
        const {title, shortDescription} = fields
        const values: Record<string, unknown> = {}
        for (const [key, kind] of Object.entries(kinds)) {
          if (!fields[key]) continue
          const read = fieldValue(kind, fields[key])
          if ('problem' in read) problems.push(`${where}: ${key} ${read.problem}`)
          else values[key] = read.value
        }
        return {
          where,
          type,
          intent: Object.values(intent).flat(),
          // The most central of each field's, for `--stats`.
          first: Object.values(intent).flatMap((names) => names.slice(0, 1)),
          text: {
            id: where,
            ...(repeats ? {group: type} : {}),
            paragraphs: [
              title,
              shortDescription ?? '',
              ...body.map((block) => block.children[0].text),
            ],
          } satisfies Text,
          documents: expand({
            _id: idPrefix + slug,
            _type: type,
            title,
            slug: {_type: 'slug', current: slug},
            ...(shortDescription ? {shortDescription} : {}),
            ...(body.length > 0 ? {body} : {}),
            ...constants,
            ...values,
            ...imageFor(slug),
          }),
        }
      })
  },
)

// --- Records ---------------------------------------------------------------------------------

type Entry = {
  slug: string
  title: string
  shortDescription: string
  paragraphs: string[]
  fields?: Record<string, unknown>
  intent?: string[]
}

const recordsOf = ({file, type, idPrefix, intentScheme}: NonNullable<DemoManifest['records']>) =>
  readFileSync(join(folder, 'data', file), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const {
        slug,
        title,
        shortDescription,
        paragraphs,
        fields,
        intent = [],
      } = JSON.parse(line) as Entry
      const where = `${file} ${slug}`
      for (const label of intent)
        if (!labelsOf.get(intentScheme)?.has(label))
          problems.push(`${where}: intent names an unknown concept "${label}"`)
      return {
        where,
        type,
        intent,
        first: intent.slice(0, 1),
        // A title is left out: a page about the record has every reason to repeat it.
        text: {id: where, paragraphs, group: 'records'} satisfies Text,
        documents: [
          {
            _id: idPrefix + slug,
            _type: type,
            title,
            slug: {_type: 'slug', current: slug},
            shortDescription,
            body: paragraphs.map((paragraph, i) => paragraphBlock(paragraph, i)),
            ...fields,
          } as ImportDocument,
        ],
      }
    })
if (manifest.records?.themed) {
  const {file, themed, intentScheme} = manifest.records
  const read = (name: string) => readFileSync(join(folder, 'data', name), 'utf8')
  const judged = read(file)
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Entry)
    .map(({slug, intent}) => [slug, intent !== undefined] as const)
  const at = manifest.taxonomies.findIndex(({schemeId}) => schemeId === intentScheme)
  const concepts = new Map(
    taxonomies[at].documents
      .filter(({_type}) => _type === 'skosConcept')
      .map(({_id, prefLabel, broader}) => [_id, {prefLabel, broader}]),
  )
  const above = (id: string): string[] =>
    concepts
      .get(id)!
      .broader.flatMap(({_ref}: {_ref: string}) => [concepts.get(_ref)!.prefLabel, ...above(_ref)])
  problems.push(
    ...themedProblems(
      themed,
      JSON.parse(read(themed)) as ThemedRecords,
      new Map(judged),
      new Map([...concepts].map(([id, {prefLabel}]) => [prefLabel, new Set(above(id))])),
      5,
    ),
  )
}
const entries = [...pages, ...(manifest.records ? recordsOf(manifest.records) : [])]

// --- Checks across the package ---------------------------------------------------------------

const documents = [
  ...taxonomies.flatMap((taxonomy) => taxonomy.documents),
  ...entries.flatMap((page) => page.documents),
]
const ids = new Set<string>()
for (const {_id, _type} of documents) {
  if (ids.has(_id)) problems.push(`duplicate document id ${_id}`)
  if (!_id.startsWith(packagePrefix) && !manifest.foreignIds?.includes(_type))
    problems.push(`${_id} doesn't start with ${packagePrefix}`)
  ids.add(_id)
}

// A reference to nothing would fail the import.
for (const {where, documents: made} of entries)
  for (const document of made)
    for (const value of Object.values<unknown>(document))
      for (const {_type, _ref} of Array.isArray(value) ? value : [])
        if (_type === 'reference' && !ids.has(_ref)) problems.push(`${where}: no document ${_ref}`)

const intended = new Set(entries.flatMap((page) => page.intent))
const unintended = taxonomies
  .flatMap((taxonomy) => taxonomy.candidates)
  .filter((label) => !intended.has(label))
if (manifest.coverage === 'report') {
  if (unintended.length > 0)
    console.log(
      `${unintended.length} concepts that no document intends${flags.stats ? `: ${unintended.join(', ')}` : ''}`,
    )
} else for (const label of unintended) problems.push(`no document intends "${label}"`)

const texts = [
  ...taxonomies.flatMap((taxonomy) => taxonomy.texts),
  ...entries.map((page) => page.text),
]
const shared = sharedPhrases(texts).map(
  ({first, second, phrase}) => `${first} and ${second} share "${phrase}"`,
)
if (manifest.sharedWording === 'report') {
  if (shared.length > 0) console.log(`${shared.length} runs of shared wording`)
} else problems.push(...shared)

if (problems.length > 0)
  fail(`${name} has ${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`)

// --- Output ----------------------------------------------------------------------------------

const out = join(folder, 'states', 'untagged.ndjson')
const ndjson = documents.map((document) => JSON.stringify(document) + '\n').join('')
const counts = [...Map.groupBy(documents, (document) => document._type)]
  .map(([type, list]) => `${list.length} ${type}`)
  .join(', ')

if (flags.check) {
  if (!existsSync(out) || readFileSync(out, 'utf8') !== ndjson)
    fail(`${name}: untagged.ndjson is out of date. Run pnpm demo:build ${name}`)
  console.log(`${name} is current: ${counts}`)
} else {
  mkdirSync(join(folder, 'states'), {recursive: true})
  writeFileSync(out, ndjson)
  console.log(`Wrote ${name}/states/untagged.ndjson: ${counts}`)
}

if (flags.stats) {
  console.log('\nDocuments intending each concept: as the first / as another')
  for (const label of taxonomies.flatMap((taxonomy) => taxonomy.labels)) {
    const main = entries.filter((page) => page.first.includes(label)).length
    const other = entries.filter((page) => page.intent.includes(label)).length - main
    console.log(`${String(main).padStart(4)} / ${String(other).padEnd(4)} ${label}`)
  }
  const none = entries.filter((page) => page.intent.length === 0).map((page) => page.where)
  if (none.length > 0) console.log(`No intended concept: ${none.join(', ')}`)
}
