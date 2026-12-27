import {readFile} from 'node:fs/promises'
import {join} from 'node:path'

import {createClient, type ClientPerspective} from '@sanity/client'

import {DATASET, PROJECT_ID, type SiteSettings} from '../settings.ts'
import type {AutoTagRun, RawArticle} from './library.ts'
import type {RawConcept, RawScheme} from './vocabulary.ts'

export type Source = {scheme: RawScheme; concepts: RawConcept[]; articles: RawArticle[]}

const ids = (field: string) => `"${field}": ${field}[]._ref`

/** The scheme, its concepts and its articles, with text for search. Read in one request. */
export const libraryQuery = ({article}: SiteSettings) => `{
  "scheme": *[_type == "skosConceptScheme" && schemeId == $schemeId][0]{
    _id, schemeId, title, baseIri, ${ids('topConcepts')}
  },
  "concepts": *[_type == "skosConcept" && _id in
    array::compact(*[_type == "skosConceptScheme" && schemeId == $schemeId][0]
      {"ids": [...coalesce(topConcepts, [])[]._ref, ...coalesce(concepts, [])[]._ref]}.ids)
  ]{
    _id, conceptId, prefLabel, altLabel, hiddenLabel, definition, baseIri, exactMatch,
    ${ids('broader')}, ${ids('related')}
  },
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

/** #### Read Library: everything the pages are built from, as it is in the dataset now. */
export async function readLibrary(
  settings: SiteSettings,
  options: ReadOptions = {},
): Promise<Source> {
  if (usesFixtures())
    return JSON.parse(await readFile(join('.fixtures', `${settings.package.name}.json`), 'utf8'))
  const source = await reader(options).fetch<Source>(libraryQuery(settings), {
    schemeId: settings.schemeId,
  })
  if (!source.scheme) throw new Error(`No scheme ${settings.schemeId} in ${DATASET}`)
  return source
}

/** #### Read Body: one article's text, with its formatting. */
export const readBody = (
  settings: SiteSettings,
  slug: string,
  options: ReadOptions = {},
): Promise<unknown[] | null> =>
  reader(options).fetch(`*[_type == "${settings.article.type}" && slug.current == $slug][0].body`, {
    slug,
  })

/** #### Read AutoTag's Run: the tags it gave, from the repository. Not in the dataset. */
export async function readAutoTagRun(settings: SiteSettings): Promise<AutoTagRun> {
  // Next would otherwise trace, and copy, the whole folder above this one.
  const path = join(/* turbopackIgnore: true */ process.cwd(), '..', settings.autoTagRun)
  return JSON.parse(await readFile(path, 'utf8'))
}
