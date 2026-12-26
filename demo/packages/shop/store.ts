import {defineArrayMember, defineField, type FieldDefinition} from 'sanity'

/**
 * #### Shopify's Fields
 * What Sanity Connect for Shopify writes: everything synced goes in each document's `store`
 * object, which editors don't change. Names and shapes follow Sanity's reference
 * (https://www.sanity.io/docs/apis-and-sdks/sanity-connect-for-shopify-reference, read
 * 2026-12-24). Metafields are left out: their values can be of any type, which a schema can't
 * describe.
 */

const text = (name: string) => defineField({name, type: 'string'})
const number = (name: string) => defineField({name, type: 'number'})
const flag = (name: string) => defineField({name, type: 'boolean'})

const shop = defineField({name: 'shop', type: 'object', fields: [text('domain')]})
const slug = defineField({name: 'slug', type: 'slug'})
const descriptionHtml = defineField({name: 'descriptionHtml', type: 'text', rows: 4})

/** On every synced document. */
const common = [
  text('title'),
  number('id'),
  text('gid'),
  text('createdAt'),
  text('updatedAt'),
  flag('isDeleted'),
  shop,
]

const store = (fields: FieldDefinition[]) =>
  defineField({
    name: 'store',
    title: 'Shopify',
    description: 'Synced from Shopify. Edit it there.',
    type: 'object',
    readOnly: true,
    options: {collapsible: true, collapsed: true},
    fields,
  })

export const productStore = store([
  ...common,
  slug,
  text('status'),
  text('productType'),
  text('vendor'),
  text('tags'),
  descriptionHtml,
  text('previewImageUrl'),
  defineField({
    name: 'priceRange',
    type: 'object',
    fields: [number('minVariantPrice'), number('maxVariantPrice')],
  }),
  defineField({
    name: 'options',
    type: 'array',
    of: [
      defineArrayMember({
        name: 'option',
        type: 'object',
        fields: [
          text('name'),
          defineField({name: 'values', type: 'array', of: [defineArrayMember({type: 'string'})]}),
        ],
      }),
    ],
  }),
  defineField({
    name: 'variants',
    type: 'array',
    of: [defineArrayMember({type: 'reference', to: [{type: 'productVariant'}], weak: true})],
  }),
])

export const variantStore = store([
  ...common,
  text('status'),
  text('sku'),
  number('price'),
  number('compareAtPrice'),
  text('option1'),
  text('option2'),
  text('option3'),
  text('previewImageUrl'),
  number('productId'),
  text('productGid'),
  defineField({
    name: 'inventory',
    type: 'object',
    fields: [text('policy'), flag('isAvailable')],
  }),
])

export const collectionStore = store([
  ...common,
  slug,
  descriptionHtml,
  text('imageUrl'),
  text('sortOrder'),
  flag('disjunctive'),
  defineField({
    name: 'rules',
    type: 'array',
    of: [
      defineArrayMember({
        type: 'object',
        fields: [text('column'), text('relation'), text('condition')],
      }),
    ],
  }),
])
