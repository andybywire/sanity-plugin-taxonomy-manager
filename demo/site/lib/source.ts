import {readFile} from 'node:fs/promises'
import {join} from 'node:path'

import {createClient, type ClientPerspective} from '@sanity/client'

import {
  DATASET,
  KINDS,
  PROJECT_ID,
  QUESTIONS,
  type CatalogSettings,
  type Kind,
  type ShopSettings,
  type SiteSettings,
} from '../settings.ts'
import type {RawItem} from './catalog.ts'
import type {AutoTagRun, RawArticle} from './library.ts'
import type {RawShop} from './shop.ts'
import type {RawConcept, RawScheme} from './vocabulary.ts'

export type Source = {scheme: RawScheme; concepts: RawConcept[]; articles: RawArticle[]}

const ids = (field: string) => `"${field}": ${field}[]._ref`

/** The scheme and its concepts, for a query that has `$schemeId`. */
const VOCABULARY = `"scheme": *[_type == "skosConceptScheme" && schemeId == $schemeId][0]{
    _id, schemeId, title, baseIri, ${ids('topConcepts')}
  },
  "concepts": *[_type == "skosConcept" && _id in
    array::compact(*[_type == "skosConceptScheme" && schemeId == $schemeId][0]
      {"ids": [...coalesce(topConcepts, [])[]._ref, ...coalesce(concepts, [])[]._ref]}.ids)
  ]{
    _id, conceptId, prefLabel, altLabel, hiddenLabel, definition, baseIri, exactMatch,
    ${ids('broader')}, ${ids('related')}
  }`

/** The scheme, its concepts and its articles, with text for search. Read in one request. */
export const libraryQuery = ({article}: SiteSettings) => `{
  ${VOCABULARY},
  "articles": *[_type == "${article.type}" && defined(slug.current)]{
    _id, "slug": slug.current, title, shortDescription,
    "text": pt::text(body),
    "tags": ${article.tags}[]._ref,
    "primaryTag": ${article.primaryTag}._ref,
    "audience": ${article.audience},
    "sources": ${article.sources}[]{title, url}
  }
}`

const client = createClient({
  projectId: PROJECT_ID,
  dataset: DATASET,
  apiVersion: '2025-02-19',
  useCdn: false,
})

export type ReadOptions = {perspective?: ClientPerspective; token?: string}

const reader = ({perspective = 'published', token}: ReadOptions) =>
  client.withConfig({perspective, ...(token ? {token} : {})})

/** Set to 1 to take tags and labels from `.fixtures/`, made by `pnpm fixtures`. */
const usesFixtures = () => process.env.SITE_FIXTURES === '1'

const readFixture = async (name: string) =>
  JSON.parse(await readFile(join('.fixtures', `${name}.json`), 'utf8'))

async function readAll<All extends {scheme: RawScheme}>(
  settings: SiteSettings | CatalogSettings,
  query: string,
  options: ReadOptions,
): Promise<All> {
  if (usesFixtures()) return readFixture(settings.package.name)
  const source = await reader(options).fetch<All>(query, {schemeId: settings.schemeId})
  if (!source.scheme) throw new Error(`No scheme ${settings.schemeId} in ${DATASET}`)
  return source
}

/** #### Read Library: everything the pages are built from, as it is in the dataset now. */
export const readLibrary = (settings: SiteSettings, options: ReadOptions = {}): Promise<Source> =>
  readAll(settings, libraryQuery(settings), options)

export type CatalogSource = {
  scheme: RawScheme
  concepts: RawConcept[]
  items: Record<Kind, RawItem[]>
}

/** The scheme, its concepts and a catalog's items of every kind. Read in one request. */
export const catalogQuery = ({kinds}: CatalogSettings) => `{
  ${VOCABULARY},
  "items": {${KINDS.map((kind) => {
    const {type, tags, links, facts} = kinds[kind]
    return `
    "${kind}": *[_type == "${type}" && defined(slug.current)]{
      _id, "slug": slug.current, title, shortDescription,
      "text": pt::text(body),
      "tags": {${tags.map(({field}) => `"${field}": [...${field}[]._ref, ${field}._ref]`).join(', ')}},
      "links": ${links ? `${links.field}[]._ref` : '[]'},
      "facts": {${facts.join(', ')}}
    }`
  }).join(',')}
  }
}`

/** #### Read Catalog: every item, with its links and tags, and the vocabulary. */
export const readCatalog = (
  settings: CatalogSettings,
  options: ReadOptions = {},
): Promise<CatalogSource> => readAll(settings, catalogQuery(settings), options)

/**
 * A shop's four schemes, with their concepts, products, guides and collections. Its products and
 * collections are as Sanity Connect for Shopify writes them, so what names one is in `store`.
 */
export const shopQuery = ({types, questions}: ShopSettings) => {
  const tags = (asked: readonly (typeof QUESTIONS)[number][]) =>
    `"tags": {${asked
      .map((question) => {
        const {field} = questions[question]
        return `"${question}": ${question === 'step' ? `[${field}._ref]` : `${field}[]._ref`}`
      })
      .join(', ')}}`
  return `{
  "schemes": *[_type == "skosConceptScheme" && schemeId in $schemeIds]{
    _id, schemeId, title, baseIri, ${ids('topConcepts')}, ${ids('concepts')}
  },
  "concepts": *[_type == "skosConcept" && _id in
    array::compact(*[_type == "skosConceptScheme" && schemeId in $schemeIds]
      {"ids": [...coalesce(topConcepts, [])[]._ref, ...coalesce(concepts, [])[]._ref]}.ids[])
  ]{
    _id, conceptId, prefLabel, altLabel, hiddenLabel, definition, baseIri, exactMatch,
    ${ids('broader')}, ${ids('related')}
  },
  "products": *[_type == "${types.product}" && defined(store.slug.current) && store.isDeleted != true]{
    _id, "slug": store.slug.current, "title": store.title, "kind": store.productType,
    shortDescription, "storeText": store.descriptionHtml, body, ingredientList, certifications,
    "price": store.priceRange.minVariantPrice, "optionName": store.options[0].name,
    "variants": store.variants[]->{"title": store.title, "price": store.price},
    ${tags(QUESTIONS)}
  },
  "guides": *[_type == "${types.guide}" && defined(slug.current)]{
    _id, "slug": slug.current, title, shortDescription, body, publishedOn,
    "products": products[]._ref, ${tags(['help', 'made', 'stand'])}
  },
  "collections": *[_type == "${types.collection}" && defined(store.slug.current) && store.isDeleted != true]{
    _id, "slug": store.slug.current, "title": store.title,
    "storeText": store.descriptionHtml, "kind": store.rules[column == "TYPE"][0].condition
  }
}`
}

export const shopParams = ({questions}: ShopSettings) => ({
  schemeIds: QUESTIONS.map((question) => questions[question].schemeId),
})

/** #### Read Shop: its four vocabularies and everything tagged from them. */
export async function readShop(
  settings: ShopSettings,
  options: ReadOptions = {},
): Promise<RawShop> {
  // `run.ts` makes the file from the package's folder, through this same query.
  if (settings.readFrom === 'files') return readFixture(settings.package.name)
  return reader(options).fetch<RawShop>(shopQuery(settings), shopParams(settings))
}

/** #### Read Body: one document's text, with its formatting. */
export const readBody = (
  type: string,
  slug: string,
  options: ReadOptions = {},
): Promise<unknown[] | null> =>
  reader(options).fetch(`*[_type == "${type}" && slug.current == $slug][0].body`, {slug})

/** #### Read AutoTag's Run: the tags it gave, from the repository. Not in the dataset. */
export async function readAutoTagRun(settings: {autoTagRun: string}): Promise<AutoTagRun> {
  // Next would otherwise trace, and copy, the whole folder above this one.
  const path = join(/* turbopackIgnore: true */ process.cwd(), '..', settings.autoTagRun)
  return JSON.parse(await readFile(path, 'utf8'))
}
