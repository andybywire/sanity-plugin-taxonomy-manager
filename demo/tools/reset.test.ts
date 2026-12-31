import assert from 'node:assert/strict'
import {describe, it} from 'node:test'

import {demoPackages, humanPast, shop, travel} from '../registry.ts'
import {planReset, type DatasetRow} from './reset.ts'

const row = (_id: string, _type: string, rest: Partial<DatasetRow> = {}): DatasetRow => ({
  _id,
  _type,
  ...rest,
})
const deleted = (rows: DatasetRow[], target: Parameters<typeof planReset>[0] = travel) => {
  const {content, taxonomy} = planReset(target, demoPackages, rows)
  return [...content, ...taxonomy].map(({_id}) => _id).sort()
}

describe('planReset', () => {
  it('takes every document of the package’s types, drafts, versions and handmade ones too', () => {
    assert.deepEqual(
      deleted([
        row('travel-guide-oaxaca', 'travelGuide'),
        row('drafts.travel-guide-oaxaca', 'travelGuide'),
        row('versions.rAbc.travel-guide-oaxaca', 'travelGuide'),
        row('2f1c-made-in-studio', 'travelStory'),
      ]),
      [
        '2f1c-made-in-studio',
        'drafts.travel-guide-oaxaca',
        'travel-guide-oaxaca',
        'versions.rAbc.travel-guide-oaxaca',
      ],
    )
  })

  it('leaves every other package alone, and what belongs to none', () => {
    const rows = [
      row('past-article-uluburun', 'pastArticle'),
      row('past-concept-kinship', 'skosConcept', {baseIri: humanPast.baseIri}),
      row('past-scheme-human-past', 'skosConceptScheme', {baseIri: humanPast.baseIri}),
      row('autoTag.past-concept-kinship', 'skosConceptAutoTag'),
      row('31ef26f1', 'plant'),
      row('0c3d', 'skosConcept', {baseIri: 'https://example.com/'}),
      row('image-abc-10x10-jpg', 'sanity.imageAsset'),
    ]
    assert.deepEqual(deleted(rows), [])
    assert.deepEqual(
      planReset(travel, demoPackages, rows).unowned.map(({_id}) => _id),
      ['31ef26f1', '0c3d'],
    )
  })

  it('finds concepts by id, by base IRI, and by a scheme of the package holding them', () => {
    const rows = [
      row('travel-scheme-interests', 'skosConceptScheme', {members: ['travel-concept-food']}),
      // A concept added from the tree, listed only by the scheme's draft.
      row('drafts.travel-scheme-interests', 'skosConceptScheme', {
        members: ['travel-concept-food', 'made-by-hand'],
      }),
      row('travel-concept-food', 'skosConcept'),
      row('drafts.made-by-hand', 'skosConcept'),
      row('orphan', 'skosConcept', {baseIri: travel.baseIri}),
      row('new-scheme', 'skosConceptScheme', {baseIri: travel.baseIri, members: ['in-new']}),
      row('in-new', 'skosConcept'),
    ]
    assert.equal(deleted(rows).length, rows.length)
  })

  it('leaves another package’s concept, even one a scheme of this package lists', () => {
    assert.deepEqual(
      deleted([
        row('travel-scheme-interests', 'skosConceptScheme', {members: ['past-concept-kinship']}),
        row('past-concept-kinship', 'skosConcept'),
      ]),
      ['travel-scheme-interests'],
    )
  })

  it('takes AutoTag’s records for what it deletes, and for what’s already gone', () => {
    assert.deepEqual(
      deleted([
        row('made-by-hand', 'skosConcept', {baseIri: travel.baseIri}),
        row('autoTag.made-by-hand', 'skosConceptAutoTag'),
        row('autoTag.travel-concept-long-gone', 'skosConceptAutoTag'),
        row('autoTag.travel-scheme-interests', 'skosConceptSchemeAutoTag'),
        row('autoTag.someone-else', 'skosConceptAutoTag'),
      ]),
      [
        'autoTag.made-by-hand',
        'autoTag.travel-concept-long-gone',
        'autoTag.travel-scheme-interests',
        'made-by-hand',
      ],
    )
  })

  it('takes the shop’s synced documents by type, since their ids are Shopify’s', () => {
    assert.deepEqual(
      deleted(
        [row('shopifyProduct-1', 'product'), row('shopifyProductVariant-2', 'productVariant')],
        shop,
      ),
      ['shopifyProduct-1', 'shopifyProductVariant-2'],
    )
  })

  it('doesn’t take a document of another type for its id alone', () => {
    assert.deepEqual(deleted([row('travel-notes', 'plant')]), [])
  })

  it('puts content apart from the taxonomy it refers to, so it can go first', () => {
    const {content, taxonomy} = planReset(travel, demoPackages, [
      row('travel-concept-food', 'skosConcept'),
      row('travel-guide-oaxaca', 'travelGuide'),
      row('autoTag.travel-concept-food', 'skosConceptAutoTag'),
    ])
    assert.deepEqual(
      content.map(({_id}) => _id),
      ['travel-guide-oaxaca'],
    )
    assert.equal(taxonomy.length, 2)
  })
})
