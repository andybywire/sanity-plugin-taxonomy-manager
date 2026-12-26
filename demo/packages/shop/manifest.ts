import {shop} from '../../registry.ts'
import type {DemoManifest} from '../../tools/manifest.ts'
import {expandCollection, expandProduct, productId} from './products.ts'

const [concerns, ingredients, values, routine] = shop.schemes
const idPrefix = 'shop-concept-'

export const manifest: DemoManifest = {
  package: shop,
  taxonomies: [
    {
      file: 'concerns.csv',
      schemeId: concerns.schemeId,
      description: 'What a person wants help with: a concern of skin, scalp, hair or teeth.',
      idPrefix,
    },
    {
      file: 'ingredients.csv',
      schemeId: ingredients.schemeId,
      description: 'The ingredients a product is built around, by what each one does.',
      idPrefix,
    },
    {
      file: 'values.csv',
      schemeId: values.schemeId,
      description:
        'What a product stands for. Certifications are a checklist on the product, not here.',
      idPrefix,
    },
    {
      file: 'routine-steps.csv',
      schemeId: routine.schemeId,
      description: 'Where a product comes in a daily or weekly routine.',
      idPrefix,
    },
  ],
  content: [
    {
      folder: 'products',
      type: 'product',
      idPrefix: 'shopifyProduct-',
      intent: {
        concerns: concerns.schemeId,
        ingredients: ingredients.schemeId,
        values: values.schemeId,
        routineStep: routine.schemeId,
      },
      fields: {
        productType: 'text',
        variants: 'text',
        shopifyDescription: 'text',
        ingredientList: 'text',
        certifications: 'list',
      },
      // Some have only Shopify's description, as many real stores start.
      thin: true,
      expand: expandProduct,
    },
    {
      folder: 'guides',
      type: 'shopGuide',
      idPrefix: 'shop-guide-',
      intent: {
        concerns: concerns.schemeId,
        ingredients: ingredients.schemeId,
        values: values.schemeId,
      },
      fields: {publishedOn: 'date', products: {references: productId}},
    },
    {
      folder: 'collections',
      type: 'collection',
      idPrefix: 'shopifyCollection-',
      intent: {},
      fields: {productType: 'text'},
      thin: true,
      expand: expandCollection,
    },
  ],
  // A guide and the products it mentions have every reason to say the same things.
  sharedWording: 'report',
  foreignIds: ['product', 'productVariant', 'collection'],
}
