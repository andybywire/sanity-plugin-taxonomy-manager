import {WAYS, type TravelSettings, type Way} from '../settings.ts'
import type {AutoTagRun} from './library.ts'
import {photoOf, type Photo, type PhotoRecords, type RawImage} from './photo.ts'
import {bySeason, readSeason, type Season} from './season.ts'
import {buildVocabulary, type Concept, type RawConcept, type RawScheme, type Vocabulary} from './vocabulary.ts'

/**
 * #### Travel
 * Guides and stories, each tagged with why you'd go and how it's done responsibly. Where a guide
 * is and when to go are facts, and kept apart from those.
 */
type RawTags = Partial<Record<Way, (string | null)[] | null>>

type RawPage = {
  _id: string
  slug: string
  title: string
  shortDescription?: string | null
  body?: unknown[] | null
  tags?: RawTags | null
}

export type RawTravelGuide = RawPage & {
  country?: string | null
  region?: string | null
  bestSeason?: string | null
  location?: {lat?: number | null; lng?: number | null} | null
  image?: RawImage | null
  related?: (string | null)[] | null
}

export type RawStory = RawPage & {
  author?: string | null
  publishedOn?: string | null
  guides?: (string | null)[] | null
}

export type RawTravel = {
  schemes: (RawScheme & {concepts?: string[] | null})[]
  concepts: RawConcept[]
  guides: RawTravelGuide[]
  stories: RawStory[]
}

export type Tags = Readonly<Record<Way, readonly Concept[]>>

/** What a guide and a story share. */
export type Tagged = {
  id: string
  slug: string
  title: string
  description: string
  body: unknown[]
  /** In the order an editor put them: the first is what it's most about. */
  tags: Tags
}

export type Guide = Tagged & {
  country: string
  region: string
  season: Season
  location: {lat: number; lng: number} | undefined
  photo: Photo | undefined
  /** The ones its writer picked by hand. The site doesn't show them: it checks itself on them. */
  picked: Guide[]
}

export type Story = Tagged & {author: string; publishedOn: string; guides: Guide[]}

export type Travel = {
  vocabularies: Readonly<Record<Way, Vocabulary>>
  /** Which question a concept answers. */
  wayOf: (concept: Concept) => Way
  concept: (slug: string) => Concept | undefined
  /** In the order of the year. */
  guides: Guide[]
  /** The newest first. */
  stories: Story[]
  guide: (slug: string) => Guide | undefined
  story: (slug: string) => Story | undefined
}

export type Vocabularies = Pick<Travel, 'vocabularies' | 'wayOf' | 'concept'>

type Settings = Pick<TravelSettings, 'conceptPrefix' | 'ways'>

/**
 * #### Build Vocabularies
 * The two, linked up once, so that a concept on a guide is the same one whichever set of tags is
 * showing, and the sets can be compared.
 */
export function buildVocabularies(
  raw: Pick<RawTravel, 'schemes' | 'concepts'>,
  {conceptPrefix, ways}: Settings,
): Vocabularies {
  const vocabularies = Object.fromEntries(
    WAYS.map((way) => {
      const {schemeId} = ways[way]
      const scheme = raw.schemes.find((one) => one.schemeId === schemeId)
      if (!scheme) throw new Error(`No scheme ${schemeId}`)
      const members = new Set([...(scheme.topConcepts ?? []), ...(scheme.concepts ?? [])])
      const concepts = raw.concepts.filter(({_id}) => members.has(_id))
      return [way, buildVocabulary(scheme, concepts, conceptPrefix)]
    }),
  ) as Record<Way, Vocabulary>
  return {
    vocabularies,
    wayOf: (concept) => WAYS.find((way) => vocabularies[way].byId.has(concept.id))!,
    concept: (slug) =>
      WAYS.map((way) => vocabularies[way].bySlug.get(slug)).find((one) => one !== undefined),
  }
}

/**
 * #### Build Travel
 *
 * @param tagsOf - a document's tags, where they aren't its own: AutoTag's
 */
export function buildTravel(
  raw: Pick<RawTravel, 'guides' | 'stories'>,
  known: Vocabularies,
  photographs: PhotoRecords = {},
  tagsOf?: (type: 'guide' | 'story', slug: string) => RawTags,
): Travel {
  const page = (type: 'guide' | 'story', one: RawPage): Tagged => {
    const given = tagsOf ? tagsOf(type, one.slug) : one.tags
    return {
      id: one._id,
      slug: one.slug,
      title: one.title,
      description: one.shortDescription ?? '',
      body: one.body ?? [],
      tags: Object.fromEntries(
        WAYS.map((way) => [
          way,
          [
            ...new Set(
              (given?.[way] ?? []).flatMap((id) =>
                id ? (known.vocabularies[way].byId.get(id) ?? []) : [],
              ),
            ),
          ],
        ]),
      ) as unknown as Tags,
    }
  }
  const isWhole = ({slug, title}: RawPage) => Boolean(slug && title)

  const guides = raw.guides
    .filter(isWhole)
    .map((one): Guide => {
      const {lat, lng} = one.location ?? {}
      return {
        ...page('guide', one),
        country: one.country ?? '',
        region: one.region ?? '',
        season: readSeason(one.bestSeason),
        location: typeof lat === 'number' && typeof lng === 'number' ? {lat, lng} : undefined,
        photo: photoOf(one.image, photographs[one.slug]),
        picked: [],
      }
    })
    .sort(bySeason)
  const byId = new Map(guides.map((guide) => [guide.id, guide]))
  const guidesOf = (ids: (string | null)[] | null | undefined) => [
    ...new Set((ids ?? []).flatMap((id) => (id && byId.get(id)) || [])),
  ]
  for (const {_id, related} of raw.guides) byId.get(_id)?.picked.push(...guidesOf(related))

  const stories = raw.stories
    .filter(isWhole)
    .map((one): Story => ({
      ...page('story', one),
      author: one.author ?? '',
      publishedOn: one.publishedOn ?? '',
      guides: guidesOf(one.guides),
    }))
    .sort(
      (a, b) =>
        b.publishedOn.localeCompare(a.publishedOn) || a.title.localeCompare(b.title, 'en'),
    )

  return {
    ...known,
    guides,
    stories,
    guide: (slug) => guides.find((one) => one.slug === slug),
    story: (slug) => stories.find((one) => one.slug === slug),
  }
}

/** #### AutoTag's Travel Tags: what its saved run gave a document. */
export function autoTagTravelTags(
  run: AutoTagRun,
  {vocabularies}: Vocabularies,
  {ways, types}: Pick<TravelSettings, 'ways' | 'types'>,
): (type: 'guide' | 'story', slug: string) => RawTags {
  return (type, slug) => {
    const given = run.documents[`${types[type]}/${slug}`]?.given
    return Object.fromEntries(
      WAYS.map((way) => [
        way,
        (given?.[ways[way].field] ?? []).flatMap(
          (label) => vocabularies[way].byLabel.get(label)?.id ?? [],
        ),
      ]),
    )
  }
}

export const allTags = ({tags}: Pick<Tagged, 'tags'>): Concept[] =>
  WAYS.flatMap((way) => tags[way])

export type TravelComparison = Record<'kept' | 'added' | 'removed', Concept[]>

/** #### Compare Travel Tags: what the review kept of AutoTag's tags, added and removed. */
export function compareTravelTags(
  reviewed: Pick<Tagged, 'tags'>,
  given: Pick<Tagged, 'tags'>,
): TravelComparison {
  const [right, first] = [allTags(reviewed), allTags(given)]
  return {
    kept: first.filter((tag) => right.includes(tag)),
    added: right.filter((tag) => !first.includes(tag)),
    removed: first.filter((tag) => !right.includes(tag)),
  }
}

/** How many of a list are tagged with a concept. */
export const taggedWith = <One extends Tagged>(list: readonly One[], concept: Concept): One[] =>
  list.filter((one) => allTags(one).includes(concept))

/** The stories that mention a guide. */
export const storiesOf = ({stories}: Pick<Travel, 'stories'>, guide: Guide): Story[] =>
  stories.filter(({guides}) => guides.includes(guide))

export type Alike = {guide: Guide; shared: Concept[]}

/**
 * #### Alike
 * The guides to go to for the same reasons: those that share the most tags. Where two share as
 * many, the one whose tags fewer guides have comes first, since a rare tag says more. No search,
 * and nothing an editor picked.
 */
export function alike(
  {guides}: Pick<Travel, 'guides'>,
  guide: Guide,
  most = 4,
): Alike[] {
  const rarity = (concept: Concept) => 1 / taggedWith(guides, concept).length
  const own = allTags(guide)
  return guides
    .filter((other) => other !== guide)
    .map((other) => {
      const shared = own.filter((tag) => allTags(other).includes(tag))
      return {guide: other, shared, weight: shared.reduce((sum, tag) => sum + rarity(tag), 0)}
    })
    .filter(({shared}) => shared.length > 0)
    .sort(
      (a, b) =>
        b.shared.length - a.shared.length ||
        b.weight - a.weight ||
        a.guide.title.localeCompare(b.guide.title, 'en'),
    )
    .slice(0, most)
    .map(({guide: other, shared}) => ({guide: other, shared}))
}
