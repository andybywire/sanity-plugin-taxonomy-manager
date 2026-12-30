import {sites} from '../settings.ts'
import {mention, SKOS, term, wholeTerm, type Json, type JsonLd} from './jsonld.ts'
import {creatorsOf} from './makers.ts'
import type {Exhibition, Museum, Work} from './museum.ts'
import type {Concept, Vocabulary} from './vocabulary.ts'
import {slugged} from './year.ts'

/**
 * JSON-LD for the museum's pages. A work is a `VisualArtwork`, with the real museum it belongs to
 * and that museum's own page for it. Its themes are defined terms in `keywords`, so that what a
 * work is made of, a fact, is never mistaken for a theme that an LLM chose.
 */
const {
  paths: {documents, concept: rooms},
  source,
} = sites.museum
export const workPath = ({slug}: {slug: string}) => `${documents.museumObject}/${slug}`
export const exhibitionPath = ({slug}: {slug: string}) => `${documents.museumExhibition}/${slug}`
export const roomPath = ({slug}: {slug: string}) => `${rooms}/${slug}`
export const placePath = (place: string) => `/places/${slugged(place)}`
export const PLAN_PATH = '/plan'
export const COLLECTION_PATH = '/collection'
export const EXHIBITIONS_PATH = documents.museumExhibition

export const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'

const some = (name: string, list: Json[]): JsonLd => (list.length > 0 ? {[name]: list} : {})
const given = (name: string, value: string): JsonLd => (value ? {[name]: value} : {})

const mentionWork = (work: Work): JsonLd => ({
  '@type': 'VisualArtwork',
  '@id': workPath(work),
  name: work.title,
  url: workPath(work),
})
const mentionExhibition = (exhibition: Exhibition): JsonLd => ({
  '@type': 'ExhibitionEvent',
  '@id': exhibitionPath(exhibition),
  name: exhibition.title,
  url: exhibitionPath(exhibition),
})

const itemList = (total: number, items: readonly JsonLd[]): JsonLd => ({
  '@type': 'ItemList',
  numberOfItems: total,
  itemListElement: items.map((item, at) => ({'@type': 'ListItem', position: at + 1, item})),
})

const about = (themes: readonly Concept[], vocabulary: Vocabulary) =>
  some(
    'keywords',
    themes.map((theme) => term(theme, vocabulary)),
  )

export function workJsonLd(
  work: Work,
  {vocabulary}: Pick<Museum, 'vocabulary'>,
  exhibitions: readonly Exhibition[],
): JsonLd {
  const {record, picture, height, place} = work
  return {
    '@context': 'https://schema.org',
    ...mentionWork(work),
    ...some(
      'creator',
      creatorsOf(work.makers).map(({name, isGroup}) => ({
        '@type': isGroup ? 'Organization' : 'Person',
        name,
      })),
    ),
    ...given('artform', record.type),
    ...given('artMedium', record.technique),
    ...given('dateCreated', record.date),
    ...(place ? {locationCreated: {'@type': 'Place', name: record.culture}} : {}),
    ...(height ? {height: {'@type': 'QuantitativeValue', value: height, unitCode: 'MTR'}} : {}),
    ...given('identifier', record.number),
    ...given('creditText', record.credit),
    license: CC0,
    ...given('sameAs', record.url),
    sourceOrganization: {'@type': 'Museum', name: source.name, url: source.url},
    ...(picture
      ? {
          image: {
            '@type': 'ImageObject',
            contentUrl: picture.url,
            license: CC0,
            creditText: source.name,
          },
        }
      : {}),
    ...about(work.themes, vocabulary),
    ...some('subjectOf', exhibitions.map(mentionExhibition)),
  }
}

export function exhibitionJsonLd(
  exhibition: Exhibition,
  {vocabulary}: Pick<Museum, 'vocabulary'>,
): JsonLd {
  return {
    '@context': 'https://schema.org',
    ...mentionExhibition(exhibition),
    ...given('description', exhibition.description),
    ...given('startDate', exhibition.opensOn),
    ...given('endDate', exhibition.closesOn),
    ...about(exhibition.themes, vocabulary),
    ...some('workFeatured', exhibition.works.map(mentionWork)),
  }
}

/** A room: its theme, and the works shown so far of however many there are. */
export function roomJsonLd(
  theme: Concept,
  {vocabulary}: Pick<Museum, 'vocabulary'>,
  total: number,
  shown: readonly Work[],
): JsonLd {
  return {
    '@context': ['https://schema.org', {skos: SKOS}],
    '@type': 'CollectionPage',
    name: theme.label,
    url: roomPath(theme),
    about: wholeTerm(theme, vocabulary),
    ...(total > 0 ? {mainEntity: itemList(total, shown.map(mentionWork))} : {}),
  }
}

export const placeJsonLd = (place: string, total: number, shown: readonly Work[]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: `Works from ${place}`,
  url: placePath(place),
  about: {'@type': 'Place', name: place},
  mainEntity: itemList(total, shown.map(mentionWork)),
})

export const collectionJsonLd = (total: number, shown: readonly Work[]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'The whole collection',
  url: COLLECTION_PATH,
  mainEntity: itemList(total, shown.map(mentionWork)),
})

export const exhibitionsJsonLd = (exhibitions: readonly Exhibition[]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Exhibitions',
  url: EXHIBITIONS_PATH,
  mainEntity: itemList(exhibitions.length, exhibitions.map(mentionExhibition)),
})

const themeSet = ({scheme, tops}: Vocabulary): JsonLd => ({
  '@type': 'DefinedTermSet',
  '@id': scheme.iri,
  name: scheme.title,
  hasDefinedTerm: tops.map((theme) => ({'@type': 'DefinedTerm', ...mention(theme)})),
})

export const planJsonLd = (vocabulary: Vocabulary): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Floor plan',
  url: PLAN_PATH,
  about: themeSet(vocabulary),
})

export const homeJsonLd = (vocabulary: Vocabulary): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: sites.museum.name,
  description: sites.museum.welcome,
  url: '/',
  about: themeSet(vocabulary),
})
