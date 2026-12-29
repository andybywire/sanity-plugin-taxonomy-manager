import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import {evaluate, parse} from 'groq-js'

import {manifest} from '../../../packages/travel/manifest.ts'
import {intendedTags} from '../../../tools/intended.ts'
import type {ImportDocument} from '../../../tools/manifest.ts'
import {travelParams, travelQuery} from '../../lib/source.ts'
import type {RawTravel} from '../../lib/travel.ts'
import {sites} from '../../settings.ts'

/**
 * Makes `.fixtures/travel.json` from the package's own folder: its import file, with the reviewed
 * tags added to each document as they'd be stored. **The site's own query then reads them,** so
 * the query is the one the dataset gets. The site doesn't need this. It's for trying a change to
 * the package before it's published: run the site with `SITE_FIXTURES=1` to use it. It has no
 * photographs, which are only in the dataset, and each page's text still comes from there.
 *
 *   node checks/travel/make-fixture.ts [folder]   `../packages/travel`, by default
 */
const [folder = '../packages/travel'] = process.argv.slice(2)
const settings = sites.travel

const documents = readFileSync(join(folder, 'states', 'untagged.ndjson'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as ImportDocument)

const byId = new Map(documents.map((document) => [document._id, document]))
// A label is looked up in its own scheme, since two vocabularies may use the same word.
const inScheme = new Map(
  documents
    .filter(({_type}) => _type === 'skosConceptScheme')
    .map(({schemeId, topConcepts = [], concepts = []}) => [
      schemeId,
      new Map(
        [...topConcepts, ...concepts].map(({_ref}: {_ref: string}) => [
          byId.get(_ref)?.prefLabel,
          _ref,
        ]),
      ),
    ]),
)
const intended = intendedTags(folder, manifest)
const unknown: string[] = []

const tagged = documents.map((document) => {
  const tags = intended.get(`${document._type}/${document.slug?.current}`)
  if (!tags) return document
  const fields = Object.values(settings.ways).map(({field, schemeId}) => [
    field,
    (tags[field] ?? []).flatMap((label) => {
      const _ref = inScheme.get(schemeId)?.get(label)
      if (!_ref) unknown.push(`${document.slug?.current}: ${label}`)
      return _ref ? [{_type: 'reference', _key: _ref, _ref}] : []
    }),
  ])
  return {...document, ...Object.fromEntries(fields)}
})
if (unknown.length > 0) throw new Error(`Tags with no concept:\n${unknown.join('\n')}`)

const params = travelParams(settings)
const read = await evaluate(parse(travelQuery(settings), {params}), {dataset: tagged, params})
const travel = (await read.get()) as RawTravel
mkdirSync('.fixtures', {recursive: true})
writeFileSync('.fixtures/travel.json', JSON.stringify(travel))
console.log(
  `From ${folder}: ${travel.concepts.length} concepts, ${travel.guides.length} guides, ${travel.stories.length} stories`,
)
