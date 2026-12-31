import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import {evaluate, parse} from 'groq-js'

import {manifest} from '../../../packages/museum/manifest.ts'
import {intendedTags, TOGETHER} from '../../../tools/intended.ts'
import type {ImportDocument} from '../../../tools/manifest.ts'
import type {RawMuseum} from '../../lib/museum.ts'
import {museumQuery} from '../../lib/source.ts'
import {sites} from '../../settings.ts'

/**
 * Makes `.fixtures/museum.json` from the package's own folder: its import file, with the themes
 * added to each document as they'd be stored. **The site's own query then reads them,** so the
 * query is the one the dataset gets. The site doesn't need this. It's for trying a change to the
 * package before it's published: run the site with `SITE_FIXTURES=1` to use it. Each page's text
 * still comes from the dataset.
 *
 *   node checks/museum/make-fixture.ts [folder]   `../packages/museum`, by default
 */
const [folder = '../packages/museum'] = process.argv.slice(2)
const settings = sites.museum

const documents = readFileSync(join(folder, 'states', 'untagged.ndjson'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as ImportDocument)

const idOf = new Map(
  documents
    .filter(({_type}) => _type === 'skosConcept')
    .map(({_id, prefLabel}) => [prefLabel as string, _id]),
)
const intended = intendedTags(folder, manifest)
// The works that AutoTag isn't judged by have theirs in a file of their own.
const themed = join(folder, 'data', 'themed.json')
if (existsSync(themed)) {
  const given = JSON.parse(readFileSync(themed, 'utf8')) as Record<string, {themes: string[]}>
  for (const [slug, {themes}] of Object.entries(given)) {
    const name = `${settings.types.work}/${slug}`
    if (!intended.has(name)) intended.set(name, {[TOGETHER]: themes})
  }
}
const unknown: string[] = []

const tagged = documents.map((document) => {
  const tags = intended.get(`${document._type}/${document.slug?.current}`)
  const labels = tags?.[settings.themes] ?? tags?.[TOGETHER]
  if (!labels) return document
  const refs = labels.flatMap((label) => {
    const _ref = idOf.get(label)
    if (!_ref) unknown.push(`${document.slug?.current}: ${label}`)
    return _ref ? [{_type: 'reference', _key: _ref, _ref}] : []
  })
  return {...document, [settings.themes]: refs}
})
if (unknown.length > 0) throw new Error(`Themes with no concept:\n${unknown.join('\n')}`)

const params = {schemeId: settings.schemeId}
const read = await evaluate(parse(museumQuery(settings), {params}), {dataset: tagged, params})
const museum = (await read.get()) as RawMuseum
mkdirSync('.fixtures', {recursive: true})
const file = '.fixtures/museum.json'
const text = JSON.stringify(museum)
if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text)
const count = (test: (work: RawMuseum['works'][number]) => unknown) =>
  museum.works.filter(test).length
console.log(
  `From ${folder}: ${museum.concepts.length} themes, ${museum.works.length} works and ${museum.exhibitions.length} exhibitions. ` +
    `${count(({tags}) => tags?.length)} works have a theme, ${count(({picture}) => picture?.url)} a picture and ${count(({height}) => height?.real)} a real height`,
)
