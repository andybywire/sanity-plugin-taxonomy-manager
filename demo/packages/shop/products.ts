import {createHash} from 'node:crypto'

import type {ImportDocument} from '../../tools/manifest.ts'

/**
 * Products as Sanity Connect for Shopify would write them (`./store.ts`), from one Markdown file
 * each. Shopify's ids are numbers, so each is worked out from the product's slug.
 */
const numberFor = (text: string) =>
  Number(BigInt(`0x${createHash('sha256').update(text).digest('hex')}`) % 9_000_000_000_000n) +
  1_000_000_000_000

export const productId = (slug: string) => `shopifyProduct-${numberFor(slug)}`

const SYNCED_AT = '2026-12-01T09:00:00Z'
const shop = {domain: 'example-shop.myshopify.com'}
const synced = (kind: string, id: number) => ({
  id,
  gid: `gid://shopify/${kind}/${id}`,
  createdAt: SYNCED_AT,
  updatedAt: SYNCED_AT,
  isDeleted: false,
  shop,
})

/** `Size: 100 g = 8.5 | 250 g = 16`, or a price alone for a product with one variant. */
function readVariants(text: string): {option: string; variants: {title: string; price: number}[]} {
  const [, option = 'Title', list = `Default Title = ${text}`] =
    text.match(/^(\w[\w ]*):(.*)$/) ?? []
  const variants = list.split('|').map((item) => {
    const [title, price] = item.split('=').map((part) => part.trim())
    if (!title || !(Number(price) > 0))
      throw new Error(`"${text}" isn't a price or a list of variants`)
    return {title, price: Number(price)}
  })
  return {option, variants}
}

/** One product and its variants, from the fields its file has. */
export function expandProduct(document: ImportDocument): ImportDocument[] {
  const {title, slug, productType, variants: list, shopifyDescription, ...rest} = document
  const id = numberFor(slug.current)
  const {option, variants} = readVariants(list)
  const prices = variants.map(({price}) => price)
  const made = variants.map((variant) => ({
    ...variant,
    id: numberFor(`${slug.current}/${variant.title}`),
  }))
  return [
    {
      ...rest,
      _id: productId(slug.current),
      store: {
        ...synced('Product', id),
        title,
        slug,
        status: 'active',
        productType,
        vendor: 'Rill & Thistle',
        tags: '',
        descriptionHtml: shopifyDescription ? `<p>${shopifyDescription}</p>` : '',
        priceRange: {minVariantPrice: Math.min(...prices), maxVariantPrice: Math.max(...prices)},
        options: [
          {_key: option, _type: 'option', name: option, values: made.map(({title}) => title)},
        ],
        variants: made.map((variant) => ({
          _key: String(variant.id),
          _type: 'reference',
          _ref: `shopifyProductVariant-${variant.id}`,
          _weak: true,
        })),
      },
    },
    ...made.map((variant) => ({
      _id: `shopifyProductVariant-${variant.id}`,
      _type: 'productVariant',
      store: {
        ...synced('ProductVariant', variant.id),
        title: variant.title,
        sku: `${slug.current}-${variant.title}`.toUpperCase().replace(/[^A-Z0-9]+/g, '-'),
        status: 'active',
        price: variant.price,
        option1: variant.title,
        option2: '',
        option3: '',
        productId: id,
        productGid: `gid://shopify/Product/${id}`,
        inventory: {policy: 'DENY', isAvailable: true},
      },
    })),
  ]
}

/** A collection of one product type, by Shopify's own kind of rule. */
export function expandCollection(document: ImportDocument): ImportDocument[] {
  const {title, slug, shortDescription, productType} = document
  const id = numberFor(`collection/${slug.current}`)
  return [
    {
      _id: `shopifyCollection-${id}`,
      _type: 'collection',
      store: {
        ...synced('Collection', id),
        title,
        slug,
        descriptionHtml: `<p>${shortDescription}</p>`,
        sortOrder: 'BEST_SELLING',
        disjunctive: false,
        rules: [
          {
            _key: 'type',
            _type: 'object',
            column: 'TYPE',
            relation: 'EQUALS',
            condition: productType,
          },
        ],
      },
    },
  ]
}
