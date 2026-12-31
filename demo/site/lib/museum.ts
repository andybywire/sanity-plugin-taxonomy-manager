import type {MuseumSettings, Place} from '../settings.ts'
import type {AutoTagRun} from './library.ts'
import {byLine, type Maker} from './makers.ts'
import {
  descendants,
  type Concept,
  type RawConcept,
  type RawScheme,
  type Vocabulary,
} from './vocabulary.ts'
import {readYears, type Years} from './when.ts'

/**
 * #### Museum
 * Works and exhibitions, each with its themes: what it shows and what it was for. Who made a work,
 * where and when are facts from its record, and kept apart from those. An exhibition's works were
 * chosen one by one, by an LLM, and not by a rule.
 */
type RawPage = {
  _id: string
  slug: string
  title: string
  shortDescription?: string | null
  tags?: (string | null)[] | null
}

export type RawWork = RawPage & {
  record?: {
    accessionNumber?: string | null
    department?: string | null
    objectType?: string | null
    culture?: string | null
    technique?: string | null
    creationDate?: string | null
    creditLine?: string | null
    url?: string | null
    makers?: Partial<Record<keyof Maker, string | null>>[] | null
  } | null
  picture?: {
    url?: string | null
    width?: number | null
    height?: number | null
    outline?: Partial<Record<keyof Outline, number | null>> | null
  } | null
  /** In meters, with which measurement it is, and why there's none. */
  height?: {real?: number | null; from?: string | null; note?: string | null} | null
}

export type RawExhibition = RawPage & {
  opensOn?: string | null
  closesOn?: string | null
  works?: (string | null)[] | null
}

export type RawMuseum = {
  scheme: RawScheme
  concepts: RawConcept[]
  works: RawWork[]
  exhibitions: RawExhibition[]
}

/** What a work and an exhibition share. */
export type Themed = {
  id: string
  slug: string
  title: string
  description: string
  themes: readonly Concept[]
}

/** Where a work is in its picture, in shares of it, from the top left. */
export type Outline = {x: number; y: number; width: number; height: number}

/** In pixels, as its museum serves it. It has an outline only where there's a backdrop. */
export type Picture = {url: string; width: number; height: number; outline?: Outline}

export type Work = Themed & {
  record: {
    number: string
    department: string
    type: string
    culture: string
    technique: string
    /** The museum's own words. */
    date: string
    credit: string
    url: string
  }
  /** Everyone its record names, in the museum's order. */
  makers: Maker[]
  /** Who made it, as a caption has it: "After Raphael." Empty if nobody's named. */
  by: string
  /** Where it's from, in the fewest words: "Korea," "Ghana." */
  place: string
  /** The wider place that has a page of its own with this one's works: Africa, for Ghana. */
  region?: string
  years: Years | undefined
  picture: Picture | undefined
  /** Its real height in meters, as its picture shows it. `undefined` if the record has none. */
  height: number | undefined
  /** Which of the museum's measurements that is, or why there's none. */
  heightNote: string
}

export type Exhibition = Themed & {opensOn: string; closesOn: string; works: Work[]}

export type Museum = {
  vocabulary: Vocabulary
  /** The oldest first. One with no date to read comes last. */
  works: Work[]
  /** In the order they open. */
  exhibitions: Exhibition[]
  work: (slug: string) => Work | undefined
  exhibition: (slug: string) => Exhibition | undefined
  /** The works with a theme, or one beneath it, the oldest first. A work is in it once. */
  within: (theme: Concept) => Work[]
  /** Those with the theme itself. */
  directly: (theme: Concept) => Work[]
}

/** #### Line Of: what a listing says of a work beneath its title: who, where from and when. */
export const lineOf = ({by, place, record}: Work): string[] =>
  [by, [place, record.date].filter(Boolean).join(', ')].filter(Boolean)

/** A country named only as a guess: "probably Uganda." */
const GUESSED = /\b(probably|possibly|presumably|perhaps|reportedly)\s+$/i

/**
 * The one country a record names, of those a region holds. None if it names several, or guesses.
 * The longest name is read first, so one Congo isn't found inside the other's.
 */
function countryIn(culture: string, holds: NonNullable<Place['holds']>): string | undefined {
  const spelled = Object.entries(holds)
    .flatMap(([country, others]) => [country, ...others].map((name) => ({country, name})))
    .sort((a, b) => b.name.length - a.name.length)
  let rest = culture.replaceAll("'", '’')
  const named = new Set<string>()
  let isGuess = false
  for (const {country, name} of spelled)
    rest = rest.replaceAll(name, (_, at: number) => {
      named.add(country)
      if (GUESSED.test(rest.slice(0, at))) isGuess = true
      return '…'
    })
  return named.size === 1 && !isGuess ? [...named][0] : undefined
}

/**
 * #### Place Of
 * Where a record says a work is from, by one name for each place. That's the first thing it names,
 * or the country within it, for a region whose records start with the region.
 */
export function placeOf(culture: string, places: MuseumSettings['places']): string {
  const first = culture.split(/[,;(]/)[0].trim()
  if (/^unknown/i.test(first)) return ''
  const known = Object.entries(places).find(([, {from}]) => from?.includes(first))
  const place = known ? known[0] : first
  const holds = places[place]?.holds
  return (holds && countryIn(culture, holds)) ?? place
}

/** The region that a place's works are also shown under. */
const regionOf = (place: string, places: MuseumSettings['places']) =>
  Object.entries(places).find(([, {holds}]) => holds && Object.hasOwn(holds, place))?.[0]

function pictureOf(picture: RawWork['picture']): Picture | undefined {
  if (!picture?.url || !picture.width || !picture.height) return undefined
  const {url, width, height, outline} = picture
  const {x, y, width: across, height: down} = outline ?? {}
  return {
    url,
    width,
    height,
    ...(across && down ? {outline: {x: x ?? 0, y: y ?? 0, width: across, height: down}} : {}),
  }
}

const LAST = Number.POSITIVE_INFINITY

/** #### By Age: the oldest first. */
export const byAge = (a: Work, b: Work): number =>
  (a.years?.from ?? LAST) - (b.years?.from ?? LAST) ||
  (a.years?.to ?? LAST) - (b.years?.to ?? LAST) ||
  a.title.localeCompare(b.title, 'en')

/**
 * #### Build Museum
 *
 * @param themesOf - a document's themes, where they aren't its own: AutoTag's
 */
export function buildMuseum(
  raw: Pick<RawMuseum, 'works' | 'exhibitions'>,
  vocabulary: Vocabulary,
  {places}: Pick<MuseumSettings, 'places'>,
  themesOf?: (type: 'work' | 'exhibition', slug: string) => readonly string[],
): Museum {
  const page = (type: 'work' | 'exhibition', one: RawPage): Themed => ({
    id: one._id,
    slug: one.slug,
    title: one.title,
    description: one.shortDescription ?? '',
    themes: [
      ...new Set(
        ((themesOf ? themesOf(type, one.slug) : one.tags) ?? []).flatMap((id) =>
          id ? (vocabulary.byId.get(id) ?? []) : [],
        ),
      ),
    ],
  })
  const isWhole = ({slug, title}: RawPage) => Boolean(slug && title)

  const works = raw.works
    .filter(isWhole)
    .map((one): Work => {
      const {record, picture, height} = one
      const culture = record?.culture ?? ''
      const makers = (record?.makers ?? []).flatMap(({name, details, role, qualifier}) =>
        name
          ? {
              // A few have a stray space after a hyphen.
              name: name.replace(/(?<=\p{L}-) (?=\p{Lu})/gu, ''),
              details: details ?? '',
              role: role ?? '',
              qualifier: qualifier ?? '',
            }
          : [],
      )
      const date = record?.creationDate ?? ''
      const place = placeOf(culture, places)
      const region = regionOf(place, places)
      return {
        ...page('work', one),
        record: {
          number: record?.accessionNumber ?? '',
          department: record?.department ?? '',
          type: record?.objectType ?? '',
          culture,
          technique: record?.technique ?? '',
          date,
          credit: record?.creditLine ?? '',
          url: record?.url ?? '',
        },
        makers,
        by: byLine(makers),
        place,
        ...(region ? {region} : {}),
        years: readYears(date),
        picture: pictureOf(picture),
        height: height?.real || undefined,
        heightNote: (height?.real ? height.from : height?.note) ?? '',
      }
    })
    .sort(byAge)

  const byId = new Map(works.map((work) => [work.id, work]))
  const exhibitions = raw.exhibitions
    .filter(isWhole)
    .map((one): Exhibition => ({
      ...page('exhibition', one),
      opensOn: one.opensOn ?? '',
      closesOn: one.closesOn ?? '',
      works: [...new Set((one.works ?? []).flatMap((id) => (id && byId.get(id)) || []))],
    }))
    .sort((a, b) => a.opensOn.localeCompare(b.opensOn) || a.title.localeCompare(b.title, 'en'))

  const direct = new Map(vocabulary.concepts.map((theme) => [theme, [] as Work[]]))
  for (const work of works) for (const theme of work.themes) direct.get(theme)!.push(work)
  const all = new Map(
    vocabulary.concepts.map((theme) => [
      theme,
      [...new Set([theme, ...descendants(theme)].flatMap((one) => direct.get(one) ?? []))].sort(
        byAge,
      ),
    ]),
  )
  const bySlug = new Map(works.map((work) => [work.slug, work]))
  return {
    vocabulary,
    works,
    exhibitions,
    work: (slug) => bySlug.get(slug),
    exhibition: (slug) => exhibitions.find((one) => one.slug === slug),
    within: (theme) => all.get(theme) ?? [],
    directly: (theme) => direct.get(theme) ?? [],
  }
}

/** #### AutoTag's Themes: what its saved run gave a document, as ids. */
export function autoTagThemes(
  run: AutoTagRun,
  {byLabel}: Pick<Vocabulary, 'byLabel'>,
  {types, themes}: Pick<MuseumSettings, 'types' | 'themes'>,
): (type: 'work' | 'exhibition', slug: string) => string[] {
  return (type, slug) =>
    (run.documents[`${types[type]}/${slug}`]?.given[themes] ?? []).flatMap(
      (label) => byLabel.get(label)?.id ?? [],
    )
}

/** How many works have a theme at all. The rest are in no room. */
export const themed = ({works}: Pick<Museum, 'works'>): number =>
  works.filter(({themes}) => themes.length > 0).length

/** #### In Room: which of a work's themes put it in a room: the room's own, or one inside it. */
export const inRoom = (one: Pick<Themed, 'themes'>, theme: Concept): Concept[] => {
  const inside = descendants(theme)
  return one.themes.filter((own) => own === theme || inside.has(own))
}

export type ThemeComparison = Record<'kept' | 'added' | 'removed', Concept[]>

/** #### Compare Themes: what the review kept of AutoTag's themes, added and removed. */
export function compareThemes(
  reviewed: Pick<Themed, 'themes'>,
  given: Pick<Themed, 'themes'>,
): ThemeComparison {
  const [right, first] = [reviewed.themes, given.themes]
  return {
    kept: first.filter((one) => right.includes(one)),
    added: right.filter((one) => !first.includes(one)),
    removed: first.filter((one) => !right.includes(one)),
  }
}

export type Elsewhere = {work: Work; shared: Concept[]}

/** A number for a pair of works, which is always the same for that pair. */
const shuffled = (one: Work, other: Work): number =>
  [...`${one.slug} ${other.slug}`].reduce(
    (hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  )

/**
 * #### Elsewhere
 * A few works that share a work's themes and come from somewhere else: another department, and
 * another place. The ones that share the most come first, and a rare theme counts for more. **No
 * two are from the same place,** while there's another to show. No search, and nothing picked.
 */
export function elsewhere(
  {works, directly}: Pick<Museum, 'works' | 'directly'>,
  work: Work,
  most = 4,
): Elsewhere[] {
  const isFromElsewhere = ({record, place}: Work) =>
    record.department !== work.record.department && place !== work.place
  const found = works
    .filter((other) => other !== work && isFromElsewhere(other))
    .map((other) => {
      const shared = work.themes.filter((theme) => other.themes.includes(theme))
      const weight = shared.reduce((sum, theme) => sum + 1 / directly(theme).length, 0)
      return {work: other, shared, weight}
    })
    .filter(({shared}) => shared.length > 0)
    .sort(
      (a, b) =>
        b.shared.length - a.shared.length ||
        b.weight - a.weight ||
        // One that can be seen, before one that can't.
        Number(b.work.picture !== undefined) - Number(a.work.picture !== undefined) ||
        // Then any order that isn't the same one for every work, or a few would be on every page.
        shuffled(work, a.work) - shuffled(work, b.work),
    )
  const chosen: typeof found = []
  for (const isStrict of [true, false])
    for (const one of found) {
      if (chosen.length === most) break
      if (chosen.includes(one)) continue
      if (isStrict && chosen.some(({work: {place}}) => place === one.work.place)) continue
      chosen.push(one)
    }
  return chosen
    .sort((a, b) => found.indexOf(a) - found.indexOf(b))
    .map(({work: other, shared}) => ({work: other, shared}))
}

/**
 * #### Left Out
 * Works on an exhibition's themes that aren't on its list: those with the most of its themes
 * first, a rare one counting for more. An exhibition with no themes has none.
 */
export function leftOut(
  {works, directly}: Pick<Museum, 'works' | 'directly'>,
  exhibition: Exhibition,
): Elsewhere[] {
  return works
    .filter((work) => !exhibition.works.includes(work))
    .map((work) => {
      const shared = exhibition.themes.filter((theme) => work.themes.includes(theme))
      return {
        work,
        shared,
        weight: shared.reduce((sum, theme) => sum + 1 / directly(theme).length, 0),
      }
    })
    .filter(({shared}) => shared.length > 0)
    .sort(
      (a, b) => b.shared.length - a.shared.length || b.weight - a.weight || byAge(a.work, b.work),
    )
    .map(({work, shared}) => ({work, shared}))
}

/** The exhibitions a work is in. */
export const exhibitionsWith = (
  {exhibitions}: Pick<Museum, 'exhibitions'>,
  work: Work,
): Exhibition[] => exhibitions.filter(({works}) => works.includes(work))

/**
 * #### Places
 * Everywhere works are from, with how many, the most first. A work is under its country, and under
 * its region too where that has a page of its own.
 */
export function placesIn({works}: Pick<Museum, 'works'>): {place: string; works: Work[]}[] {
  const places = new Map<string, Work[]>()
  for (const work of works)
    for (const place of [work.place, work.region])
      if (place) places.set(place, [...(places.get(place) ?? []), work])
  return [...places]
    .map(([place, list]) => ({place, works: list}))
    .sort((a, b) => b.works.length - a.works.length || a.place.localeCompare(b.place, 'en'))
}

export type Change = {theme: Concept; was: number; is: number}

/**
 * #### Changes
 * How each theme's share of the works differs between two sets of themes, the largest first. A
 * share and not a count, since one set may cover far more works than the other. **Only a work
 * with a theme counts,** in either.
 */
export function changes(before: Museum, after: Museum): Change[] {
  const share = (museum: Museum, theme: Concept) =>
    museum.within(theme).length / Math.max(1, themed(museum))
  return before.vocabulary.concepts
    .map((theme) => ({theme, was: share(before, theme), is: share(after, theme)}))
    .sort((a, b) => Math.abs(b.is - b.was) - Math.abs(a.is - a.was))
}

/** Whether an exhibition is on, coming or over, on a day written `2026-12-29`. */
export const showing = (
  {opensOn, closesOn}: Pick<Exhibition, 'opensOn' | 'closesOn'>,
  today: string,
): 'now' | 'coming' | 'past' =>
  opensOn > today ? 'coming' : closesOn && closesOn < today ? 'past' : 'now'
