import {defineArrayMember, defineField, defineType} from 'sanity'

import {
  bodyField,
  contentReferences,
  dateField,
  imageField,
  pageFields,
  shortDescriptionField,
  tagField,
  tagsField,
} from '../../fields'
import {shop} from '../../registry'
import {collectionStore, productStore, variantStore} from './store'

const [concerns, ingredients, values, routine] = shop.schemes

/**
 * A product's text beside `store`. Its title is `store.title`, which AutoTag can't read as a
 * content field, since those are top-level names only.
 */
const autoTag = {contentFields: ['shortDescription', 'body']}

const product = defineType({
  name: 'product',
  title: 'Product',
  type: 'document',
  fields: [
    productStore,
    tagsField({
      name: 'concerns',
      title: 'Concerns',
      schemeId: concerns.schemeId,
      max: 3,
      autoTag,
    }),
    tagsField({
      name: 'ingredients',
      title: 'Key Ingredients',
      schemeId: ingredients.schemeId,
      max: 4,
      autoTag,
    }),
    tagsField({name: 'values', title: 'Values', schemeId: values.schemeId, max: 3, autoTag}),
    tagField({name: 'routineStep', title: 'Routine Step', schemeId: routine.schemeId, autoTag}),
    shortDescriptionField,
    bodyField,
    // Facts that have to be right, so a checklist an editor fills in, not tags.
    defineField({
      name: 'certifications',
      title: 'Certifications',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
      options: {
        list: ['Certified organic', 'Certified cruelty-free', 'Certified vegan', 'Fair trade'],
      },
    }),
    defineField({name: 'ingredientList', title: 'Full Ingredient List', type: 'text', rows: 3}),
    imageField,
  ],
  preview: {select: {title: 'store.title', subtitle: 'store.productType', media: 'image'}},
})

const productVariant = defineType({
  name: 'productVariant',
  title: 'Product Variant',
  type: 'document',
  fields: [variantStore],
  preview: {select: {title: 'store.title', subtitle: 'store.sku'}},
})

const collection = defineType({
  name: 'collection',
  title: 'Collection',
  type: 'document',
  fields: [collectionStore],
  preview: {select: {title: 'store.title'}},
})

const guide = defineType({
  name: 'shopGuide',
  title: 'Guide',
  type: 'document',
  fields: [
    ...pageFields(
      tagsField({name: 'concerns', title: 'Concerns', schemeId: concerns.schemeId, max: 3}),
      tagsField({
        name: 'ingredients',
        title: 'Key Ingredients',
        schemeId: ingredients.schemeId,
        max: 3,
      }),
      tagsField({name: 'values', title: 'Values', schemeId: values.schemeId, max: 2}),
    ),
    dateField('publishedOn', 'Published On'),
    imageField,
    contentReferences('products', 'Products Mentioned', 'product'),
  ],
  preview: {select: {title: 'title', subtitle: 'publishedOn', media: 'image'}},
})

export const shopTypes = [product, guide, productVariant, collection]
