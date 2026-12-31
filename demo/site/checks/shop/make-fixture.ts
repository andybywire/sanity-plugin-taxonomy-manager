import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

import {evaluate, parse} from 'groq-js'

import {manifest} from '../../../packages/shop/manifest.ts'
import type {ImportDocument} from '../../../tools/manifest.ts'
import {intendedTags} from '../../../tools/intended.ts'
import type {RawShop} from '../../lib/shop.ts'
import {shopParams, shopQuery} from '../../lib/source.ts'
import {sites} from '../../settings.ts'

/**
 * Makes `.fixtures/shop.json` from the package's own folder: its import file, with the reviewed
 * tags added to each document as they'd be stored. **The site's own query then reads them,** so
 * the query is the same one the dataset gets, and the pages can't tell the difference. The
 * site doesn't need this. It's for trying a change to the package before it's published: run the
 * site with `SITE_FIXTURES=1` to use it. It needs no network.
 *
 *   node checks/shop/make-fixture.ts [folder]   `../packages/shop`, by default
 */
const [folder = '../packages/shop'] = process.argv.slice(2)
const settings = sites.shop

const documents = readFileSync(join(folder, 'states', 'untagged.ndjson'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => JSON.parse(line) as ImportDocument)

// A label is looked up in its own scheme, since two vocabularies may use the same word.
const byId = new Map(documents.map((document) => [document._id, document]))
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
const slugOf = (document: ImportDocument) => (document.store ?? document).slug?.current
const intended = intendedTags(folder, manifest)
const unknown: string[] = []

const tagged = documents.map((document) => {
  const tags = intended.get(`${document._type}/${slugOf(document)}`)
  if (!tags) return document
  const fields = Object.values(settings.questions).flatMap(({field, schemeId}) => {
    const references = (tags[field] ?? []).flatMap((label) => {
      const _ref = inScheme.get(schemeId)?.get(label)
      if (!_ref) unknown.push(`${slugOf(document)}: ${label}`)
      return _ref ? [{_type: 'reference', _key: _ref, _ref}] : []
    })
    if (references.length === 0) return []
    return [[field, field === settings.questions.step.field ? references[0] : references]]
  })
  return {...document, ...Object.fromEntries(fields)}
})
if (unknown.length > 0) throw new Error(`Tags with no concept:\n${unknown.join('\n')}`)

const params = shopParams(settings)
const read = await evaluate(parse(shopQuery(settings), {params}), {dataset: tagged, params})
const shop = (await read.get()) as RawShop
mkdirSync('.fixtures', {recursive: true})
writeFileSync('.fixtures/shop.json', JSON.stringify(shop))
console.log(
  `From ${folder}: ${shop.concepts.length} concepts, ${shop.products.length} products, ${shop.guides.length} guides, ${shop.collections.length} collections`,
)
