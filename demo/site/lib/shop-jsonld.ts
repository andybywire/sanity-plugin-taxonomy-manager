import {sites} from '../settings.ts'
import {SKOS, term, wholeTerm, type Json, type JsonLd} from './jsonld.ts'
import {allTags, type Collection, type Guide, type Product, type Shop} from './shop.ts'
import type {Concept} from './vocabulary.ts'

/**
 * JSON-LD for the shop's pages. A product has its price as an `Offer`, and its tags as defined
 * terms in `keywords`, which is where schema.org lets a product name them. Its ingredient list and
 * certifications go in properties of their own, so that a fact is never mistaken for a tag.
 *
 * It says nothing about what a product treats, or that anyone reviewed or rated it.
 */
export const productPath = ({slug}: {slug: string}) =>
  `${sites.shop.paths.documents.product}/${slug}`
export const guidePath = ({slug}: {slug: string}) =>
  `${sites.shop.paths.documents.shopGuide}/${slug}`
export const collectionPath = ({slug}: {slug: string}) =>
  `${sites.shop.paths.documents.collection}/${slug}`
export const termPath = ({slug}: {slug: string}) => `${sites.shop.paths.concept}/${slug}`

const some = (name: string, list: Json[]): JsonLd => (list.length > 0 ? {[name]: list} : {})

const tagTerm =
  ({answers, questionOf}: Shop) =>
  (concept: Concept): JsonLd =>
    term(concept, answers[questionOf(concept)])

const offer = (price: number, name?: string): JsonLd => ({
  '@type': 'Offer',
  ...(name ? {name} : {}),
  price: price.toFixed(2),
  priceCurrency: sites.shop.currency,
})

/** A product as another page names it. */
const mention = (product: Product): JsonLd => ({
  '@type': 'Product',
  '@id': productPath(product),
  name: product.title,
  url: productPath(product),
  offers: offer(product.price),
})
const mentionGuide = (guide: Guide): JsonLd => ({
  '@type': 'Article',
  '@id': guidePath(guide),
  headline: guide.title,
  url: guidePath(guide),
})
const itemList = (products: readonly Product[]): JsonLd => ({
  '@type': 'ItemList',
  numberOfItems: products.length,
  itemListElement: products.map((product, at) => ({
    '@type': 'ListItem',
    position: at + 1,
    item: mention(product),
  })),
})

export function productJsonLd(product: Product, shop: Shop): JsonLd {
  const path = productPath(product)
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': path,
    name: product.title,
    ...(product.description ? {description: product.description} : {}),
    url: path,
    category: product.kind,
    brand: {'@type': 'Brand', name: sites.shop.brand},
    offers: product.sizes
      ? product.sizes.list.map(({title, price}) => offer(price, title))
      : offer(product.price),
    ...some('keywords', allTags(product).map(tagTerm(shop))),
    ...(product.ingredients
      ? {
          additionalProperty: {
            '@type': 'PropertyValue',
            name: 'Ingredient list',
            value: product.ingredients,
          },
        }
      : {}),
    ...some(
      'hasCertification',
      product.certifications.map((name) => ({'@type': 'Certification', name})),
    ),
  }
}

export function guideJsonLd(guide: Guide, shop: Shop): JsonLd {
  const path = guidePath(guide)
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': path,
    headline: guide.title,
    ...(guide.description ? {description: guide.description} : {}),
    url: path,
    ...(guide.publishedOn ? {datePublished: guide.publishedOn} : {}),
    ...some('about', allTags(guide).map(tagTerm(shop))),
    ...some('mentions', guide.products.map(mention)),
  }
}

export function termJsonLd(
  concept: Concept,
  shop: Shop,
  products: readonly Product[],
  guides: readonly Guide[],
): JsonLd {
  return {
    '@context': ['https://schema.org', {skos: SKOS}],
    '@type': 'CollectionPage',
    name: concept.label,
    url: termPath(concept),
    about: wholeTerm(concept, shop.answers[shop.questionOf(concept)]),
    ...(products.length > 0 ? {mainEntity: itemList(products)} : {}),
    ...some('mentions', guides.map(mentionGuide)),
  }
}

export const collectionJsonLd = (collection: Collection): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: collection.title,
  ...(collection.description ? {description: collection.description} : {}),
  url: collectionPath(collection),
  mainEntity: itemList(collection.products),
})

/** The sentence: the site itself with nothing chosen, and what was found once something is. */
export function sentenceJsonLd(
  {url, name, about}: {url: string; name: string; about: readonly Concept[]},
  shop: Shop,
  products: readonly Product[],
  guides: readonly Guide[],
): JsonLd {
  if (url === '/')
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: sites.shop.name,
      description: sites.shop.welcome,
      url,
      about: Object.values(shop.answers).map(({scheme}) => ({
        '@type': 'DefinedTermSet',
        '@id': scheme.iri,
        name: scheme.title,
      })),
    }
  return {
    '@context': 'https://schema.org',
    '@type': 'SearchResultsPage',
    name,
    url,
    ...some('about', about.map(tagTerm(shop))),
    ...(products.length > 0 ? {mainEntity: itemList(products)} : {}),
    ...some('mentions', guides.map(mentionGuide)),
  }
}
