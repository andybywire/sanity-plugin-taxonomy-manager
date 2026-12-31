import {sites, type Question} from '../settings.ts'
import {buildShop, buildVocabularies, type RawGuide, type RawProduct, type RawShop} from './shop.ts'
import type {RawConcept} from './vocabulary.ts'

/** A small shop, by hand, for the tests. Its concepts share slugs with the real one's. */
const {questions} = sites.shop

const concept = (id: string, prefLabel: string, more: Partial<RawConcept> = {}): RawConcept => ({
  _id: `shop-concept-${id}`,
  conceptId: id.toUpperCase(),
  prefLabel,
  baseIri: 'https://example.com/shop/',
  ...more,
})
const under = (id: string) => ({broader: [`shop-concept-${id}`]})

const byQuestion: Record<Question, {tops: RawConcept[]; rest: RawConcept[]}> = {
  help: {
    tops: [concept('skin-concerns', 'Skin Concerns'), concept('hair-concerns', 'Hair Concerns')],
    rest: [
      concept('dry-skin', 'Dry Skin', {...under('skin-concerns'), altLabel: ['Tight Skin']}),
      concept('body-odor', 'Body Odor', {...under('skin-concerns'), hiddenLabel: ['BO', 'smelly']}),
      concept('oily-skin', 'Oily Skin', under('skin-concerns')),
      concept('oily-scalp', 'Oily Scalp', {
        ...under('hair-concerns'),
        altLabel: ['Greasy Hair', 'Oily Roots'],
      }),
    ],
  },
  made: {
    tops: [concept('oils-butters', 'Plant Oils and Butters')],
    rest: [
      concept('shea-butter', 'Shea Butter', {
        ...under('oils-butters'),
        related: ['shop-concept-dry-skin'],
      }),
      concept('coconut-oil', 'Coconut Oil', under('oils-butters')),
      concept('olive-oil', 'Olive Oil', under('oils-butters')),
      concept('castile-soap', 'Castile Soap', {altLabel: ['Olive Oil Soap', 'Soap']}),
    ],
  },
  stand: {
    tops: [
      concept('fragrance-free', 'Fragrance-Free', {altLabel: ['Unscented']}),
      concept('refillable', 'Refillable'),
      concept('giving-back', 'Giving Back'),
    ],
    rest: [],
  },
  step: {
    tops: [
      concept('mask', 'Mask'),
      concept('shave', 'Shave'),
      concept('cleanse', 'Cleanse', {altLabel: ['Body Wash', 'Wash']}),
      concept('moisturize', 'Moisturize'),
      concept('shampoo', 'Shampoo'),
      concept('deodorize', 'Deodorize'),
    ],
    rest: [],
  },
}

type TagSlugs = Partial<Record<Question, string[]>>
const refs = (tags: TagSlugs) =>
  Object.fromEntries(
    Object.entries(tags).map(([question, slugs]) => [
      question,
      slugs.map((slug) => `shop-concept-${slug}`),
    ]),
  )

export const product = (
  slug: string,
  tags: TagSlugs,
  more: Partial<RawProduct> = {},
): RawProduct => ({
  _id: `p-${slug}`,
  slug,
  title: slug.replaceAll('-', ' '),
  kind: 'Bar Soap',
  ingredientList: 'Olive oil, water',
  price: 10,
  tags: refs(tags),
  ...more,
})

export const guide = (
  slug: string,
  tags: TagSlugs,
  products: string[] = [],
  more: Partial<RawGuide> = {},
): RawGuide => ({
  _id: `g-${slug}`,
  slug,
  title: slug.replaceAll('-', ' '),
  products: products.map((one) => `p-${one}`),
  tags: refs(tags),
  ...more,
})

export const rawShop = (products: RawProduct[], guides: RawGuide[] = []): RawShop => ({
  schemes: Object.entries(byQuestion).map(([question, {tops, rest}]) => ({
    _id: `s-${question}`,
    schemeId: questions[question as Question].schemeId,
    title: question,
    baseIri: 'https://example.com/shop/',
    topConcepts: tops.map(({_id}) => _id),
    concepts: rest.map(({_id}) => _id),
  })),
  concepts: Object.values(byQuestion).flatMap(({tops, rest}) => [...tops, ...rest]),
  products,
  guides,
  collections: [{_id: 'c', slug: 'bar-soaps', title: 'Bar Soaps', kind: 'Bar Soap'}],
})

export const shopOf = (products: RawProduct[], guides?: RawGuide[]) => {
  const raw = rawShop(products, guides)
  return buildShop(raw, buildVocabularies(raw, sites.shop))
}
