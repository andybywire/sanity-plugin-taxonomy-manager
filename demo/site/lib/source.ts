import {readFile} from 'node:fs/promises'
import {join} from 'node:path'

import {createClient, type ClientPerspective} from '@sanity/client'

import {
  DATASET,
  KINDS,
  PROJECT_ID,
  type CatalogSettings,
  type Kind,
  type SiteSettings,
} from '../settings.ts'
import type {RawItem} from './catalog.ts'
import type {AutoTagRun, RawArticle} from './library.ts'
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

async function readAll<All extends {scheme: RawScheme}>(
  settings: SiteSettings | CatalogSettings,
  query: string,
  options: ReadOptions,
): Promise<All> {
  if (usesFixtures())
    return JSON.parse(await readFile(join('.fixtures', `${settings.package.name}.json`), 'utf8'))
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
