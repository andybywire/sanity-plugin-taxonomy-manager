import {sites, WAYS} from '../settings.ts'
import {SKOS, term, wholeTerm, type Json, type JsonLd} from './jsonld.ts'
import {pictureAt, type Photo} from './photo.ts'
import {allTags, type Guide, type Story, type Travel} from './travel.ts'
import type {Concept} from './vocabulary.ts'

/**
 * JSON-LD for the travel pages. A guide is an `Article` about a `Place`, with its coordinates, and
 * its tags are defined terms in `keywords`. So a place, which is a fact, is never mistaken for
 * a tag. Its photograph has its own license and author.
 *
 * It says nothing about ratings or reviews, because there aren't any.
 */
const {documents, concept: terms} = sites.travel.paths
export const guidePath = ({slug}: {slug: string}) => `${documents.travelGuide}/${slug}`
export const storyPath = ({slug}: {slug: string}) => `${documents.travelStory}/${slug}`
export const termPath = ({slug}: {slug: string}) => `${terms}/${slug}`
export const STORIES_PATH = documents.travelStory
export const PHOTOGRAPHS_PATH = '/photographs'

const some = (name: string, list: Json[]): JsonLd => (list.length > 0 ? {[name]: list} : {})

const tagTerm =
  ({vocabularies, wayOf}: Travel) =>
  (concept: Concept): JsonLd =>
    term(concept, vocabularies[wayOf(concept)])

const mentionGuide = (guide: Guide): JsonLd => ({
  '@type': 'Article',
  '@id': guidePath(guide),
  headline: guide.title,
  url: guidePath(guide),
})
const mentionStory = (story: Story): JsonLd => ({
  '@type': 'Article',
  '@id': storyPath(story),
  headline: story.title,
  url: storyPath(story),
})

const image = (photo: Photo): JsonLd => {
  const {author, license, licenseUrl, page} = photo.credit
  return {
    '@type': 'ImageObject',
    contentUrl: pictureAt(photo, 1280),
    ...(photo.alt ? {description: photo.alt} : {}),
    ...(author
      ? {
          creditText: license ? `${author}, ${license}` : author,
          creator: {'@type': 'Person', name: author},
        }
      : {}),
    ...(licenseUrl ? {license: licenseUrl} : {}),
    ...(page ? {acquireLicensePage: page} : {}),
  }
}

const place = ({region, country, location}: Guide): JsonLd => ({
  '@type': 'Place',
  name: [region, country].filter(Boolean).join(', '),
  ...(country ? {address: {'@type': 'PostalAddress', addressCountry: country}} : {}),
  ...(location
    ? {geo: {'@type': 'GeoCoordinates', latitude: location.lat, longitude: location.lng}}
    : {}),
})

export function guideJsonLd(guide: Guide, travel: Travel): JsonLd {
  return {
    '@context': 'https://schema.org',
    ...mentionGuide(guide),
    ...(guide.description ? {description: guide.description} : {}),
    about: place(guide),
    ...some('keywords', allTags(guide).map(tagTerm(travel))),
    ...(guide.photo ? {image: image(guide.photo)} : {}),
  }
}

export function storyJsonLd(story: Story, travel: Travel): JsonLd {
  return {
    '@context': 'https://schema.org',
    ...mentionStory(story),
    ...(story.description ? {description: story.description} : {}),
    ...(story.author ? {author: {'@type': 'Person', name: story.author}} : {}),
    ...(story.publishedOn ? {datePublished: story.publishedOn} : {}),
    ...some('keywords', allTags(story).map(tagTerm(travel))),
    ...some('mentions', story.guides.map(mentionGuide)),
  }
}

const itemList = (items: readonly JsonLd[]): JsonLd => ({
  '@type': 'ItemList',
  numberOfItems: items.length,
  itemListElement: items.map((item, at) => ({'@type': 'ListItem', position: at + 1, item})),
})

export function termJsonLd(
  concept: Concept,
  travel: Travel,
  guides: readonly Guide[],
  stories: readonly Story[],
): JsonLd {
  return {
    '@context': ['https://schema.org', {skos: SKOS}],
    '@type': 'CollectionPage',
    name: concept.label,
    url: termPath(concept),
    about: wholeTerm(concept, travel.vocabularies[travel.wayOf(concept)]),
    ...(guides.length > 0 ? {mainEntity: itemList(guides.map(mentionGuide))} : {}),
    ...some('mentions', stories.map(mentionStory)),
  }
}

/** The year: the site itself with nothing chosen, and what fits once something is. */
export function yearJsonLd(
  {url, name, about}: {url: string; name: string; about: readonly Concept[]},
  travel: Travel,
  guides: readonly Guide[],
): JsonLd {
  if (url === '/')
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: sites.travel.name,
      description: sites.travel.welcome,
      url,
      about: WAYS.map((way) => {
        const {scheme} = travel.vocabularies[way]
        return {'@type': 'DefinedTermSet', '@id': scheme.iri, name: scheme.title}
      }),
    }
  return {
    '@context': 'https://schema.org',
    '@type': 'SearchResultsPage',
    name,
    url,
    ...some('about', about.map(tagTerm(travel))),
    ...(guides.length > 0 ? {mainEntity: itemList(guides.map(mentionGuide))} : {}),
  }
}

export const storiesJsonLd = (stories: readonly Story[]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Stories',
  url: STORIES_PATH,
  mainEntity: itemList(stories.map(mentionStory)),
})

export const photographsJsonLd = (guides: readonly Guide[]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'Photographs',
  url: PHOTOGRAPHS_PATH,
  mainEntity: itemList(guides.flatMap(({photo}) => (photo ? [image(photo)] : []))),
})
