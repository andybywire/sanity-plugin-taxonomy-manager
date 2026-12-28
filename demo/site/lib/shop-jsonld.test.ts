import assert from 'node:assert/strict'
import {test} from 'node:test'

import {guideJsonLd, productJsonLd, sentenceJsonLd, termJsonLd} from './shop-jsonld.ts'
import {guide, product, shopOf} from './shop-fixture.ts'
import type {JsonLd} from './jsonld.ts'

const shop = shopOf(
  [
    product(
      'stick',
      {help: ['body-odor'], stand: ['refillable']},
      {
        price: 7,
        optionName: 'Size',
        variants: [
          {title: 'Small', price: 7},
          {title: 'Large', price: 12.5},
        ],
        certifications: ['Certified vegan'],
      },
    ),
    product('bar', {}, {price: 8.5}),
  ],
  [guide('on-sweat', {help: ['body-odor']}, ['stick'])],
)

test('a product has an offer for each price, with its currency', () => {
  assert.deepEqual(productJsonLd(shop.product('bar')!, shop).offers, {
    '@type': 'Offer',
    price: '8.50',
    priceCurrency: 'USD',
  })
  const offers = productJsonLd(shop.product('stick')!, shop).offers as JsonLd[]
  assert.deepEqual(
    offers.map(({name, price}) => [name, price]),
    [
      ['Small', '7.00'],
      ['Large', '12.50'],
    ],
  )
})

test('a product’s tags are defined terms, each in its own vocabulary', () => {
  const tags = productJsonLd(shop.product('stick')!, shop).keywords as JsonLd[]
  assert.deepEqual(
    tags.map((tag) => [tag['@id'], tag.inDefinedTermSet]),
    [
      ['https://example.com/shop/BODY-ODOR', 'https://example.com/shop/pTFIUQ'],
      ['https://example.com/shop/REFILLABLE', 'https://example.com/shop/Odtrd1'],
    ],
  )
  assert.equal(productJsonLd(shop.product('bar')!, shop).keywords, undefined)
})

test('facts are kept out of the tags', () => {
  const data = productJsonLd(shop.product('stick')!, shop)
  assert.equal((data.additionalProperty as JsonLd).value, 'Olive oil, water')
  assert.deepEqual(data.hasCertification, [{'@type': 'Certification', name: 'Certified vegan'}])
})

test('a guide is about its tags, and mentions the products it links to', () => {
  const data = guideJsonLd(shop.guide('on-sweat')!, shop)
  assert.equal((data.about as JsonLd[])[0].name, 'Body Odor')
  assert.equal((data.mentions as JsonLd[])[0]['@id'], '/products/stick')
})

test('no page’s data has a hidden label', () => {
  const concept = shop.vocabulary.bySlug.get('body-odor')!
  const data = [
    termJsonLd(concept, shop, shop.products, shop.guides),
    productJsonLd(shop.product('stick')!, shop),
    sentenceJsonLd({url: '/?help=body-odor', name: 'x', about: [concept]}, shop, shop.products, []),
  ]
  assert.doesNotMatch(JSON.stringify(data), /smelly|"BO"/)
})
