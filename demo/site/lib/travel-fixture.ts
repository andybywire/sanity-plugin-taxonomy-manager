import {sites, type Way} from '../settings.ts'
import type {PhotoRecord} from './photo.ts'
import {
  buildTravel,
  buildVocabularies,
  type RawStory,
  type RawTravel,
  type RawTravelGuide,
} from './travel.ts'
import type {RawConcept} from './vocabulary.ts'

/** A few guides and stories, by hand, for the tests. Terms share slugs with the real ones. */
const {ways} = sites.travel

const concept = (id: string, prefLabel: string, more: Partial<RawConcept> = {}): RawConcept => ({
  _id: `travel-concept-${id}`,
  conceptId: id.toUpperCase(),
  prefLabel,
  baseIri: 'https://example.com/travel/',
  ...more,
})

const terms: Record<Way, RawConcept[]> = {
  for: [
    concept('hiking', 'Hiking', {altLabel: ['Walking', 'Trekking'], hiddenLabel: ['hikeing']}),
    concept('cycling', 'Cycling', {altLabel: ['Bike Touring']}),
    concept('wildlife-watching', 'Wildlife Watching', {altLabel: ['Safaris']}),
    concept('stargazing', 'Stargazing', {altLabel: ['Dark Skies', 'Night Sky Viewing']}),
  ],
  how: [
    concept('trail-care', 'Trail Care', {related: ['travel-concept-fair-work']}),
    concept('fair-work', 'Fair Work', {altLabel: ['Porter Welfare']}),
    concept('slow-travel', 'Slow Travel'),
  ],
}

type TagSlugs = Partial<Record<Way, string[]>>
const refs = (tags: TagSlugs) =>
  Object.fromEntries(
    Object.entries(tags).map(([way, slugs]) => [way, slugs.map((one) => `travel-concept-${one}`)]),
  )
const titled = (slug: string) =>
  slug.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())

export const guide = (
  slug: string,
  bestSeason: string,
  tags: TagSlugs,
  more: Partial<RawTravelGuide> = {},
): RawTravelGuide => ({
  _id: `g-${slug}`,
  slug,
  title: titled(slug),
  country: 'Peru',
  region: 'Cusco',
  bestSeason,
  tags: refs(tags),
  ...more,
})

export const story = (
  slug: string,
  publishedOn: string,
  tags: TagSlugs,
  guides: string[] = [],
): RawStory => ({
  _id: `s-${slug}`,
  slug,
  title: titled(slug),
  author: 'A Writer',
  publishedOn,
  guides: guides.map((one) => `g-${one}`),
  tags: refs(tags),
})

export const rawTravel = (guides: RawTravelGuide[], stories: RawStory[] = []): RawTravel => ({
  schemes: Object.entries(terms).map(([way, concepts]) => ({
    _id: `scheme-${way}`,
    schemeId: ways[way as Way].schemeId,
    title: way,
    baseIri: 'https://example.com/travel/',
    topConcepts: concepts.map(({_id}) => _id),
  })),
  concepts: Object.values(terms).flat(),
  guides,
  stories,
})

export const travelOf = (guides: RawTravelGuide[], stories?: RawStory[]) => {
  const raw = rawTravel(guides, stories)
  return buildTravel(raw, buildVocabularies(raw, sites.travel))
}

export const record: PhotoRecord = {
  small: {
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/A_place.jpg/960px-A_place.jpg?utm_source=x',
  },
  page: 'https://commons.wikimedia.org/wiki/File:A_place.jpg',
  author: 'Ann Other',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  alt: 'A place, from above',
  width: 1840,
  focalPoint: {x: 0.3, y: 0.655},
}
