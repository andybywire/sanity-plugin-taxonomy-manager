import type {MuseumSettings} from '../settings.ts'
import {namesToFind} from './makers.ts'
import {byAge, placesIn, type Exhibition, type Museum, type Work} from './museum.ts'
import {explain, findNamed, isNamed} from './names.ts'
import type {Concept} from './vocabulary.ts'
import {isCommon, nameKeys} from './words.ts'

/**
 * #### Museum Offers
 * What a typed word finds: themes by any of their names, then the places works are from, then
 * exhibitions by title, and works by title or by who made them. A theme has a room. The others are facts, and have pages.
 */
export type MuseumOffers = {
  /** With why it was found, where its name doesn't say. **It never says a hidden name.** */
  themes: {theme: Concept; why?: string}[]
  places: {place: string; works: Work[]; why?: string}[]
  exhibitions: Exhibition[]
  /** The oldest first. */
  works: Work[]
  /** The one thing it can mean, which Enter opens. */
  only?: Only
}
export type Only =
  | {kind: 'theme'; theme: Concept}
  | {kind: 'place'; place: string}
  | {kind: 'exhibition'; exhibition: Exhibition}
  | {kind: 'work'; work: Work}

export function findInMuseum(
  museum: Pick<Museum, 'vocabulary' | 'works' | 'exhibitions'>,
  typed: string,
  {places: known}: Pick<MuseumSettings, 'places'>,
): MuseumOffers {
  // One letter starts too many names to say anything, and "the" is in too many.
  if (typed.trim().length < 2 || isCommon(typed))
    return {themes: [], places: [], exhibitions: [], works: []}
  const named = isNamed(typed)
  const wholes = nameKeys(typed)
  const isWhole = (name: string) => nameKeys(name).some((key) => key !== '' && wholes.includes(key))

  // Some of the words isn't enough: "death of Dido" isn't every theme with one of them.
  const found = findNamed(museum.vocabulary.concepts, typed).filter(({by}) => by !== 'part')
  const places = placesIn(museum).flatMap(({place, works}) => {
    const {from = [], also = []} = known[place] ?? {}
    const other = [...also, ...from].find(isWhole)
    if (!named(place) && !other) return []
    return [
      {
        place,
        works,
        isWhole: other !== undefined || isWhole(place),
        ...(other && !named(place) ? {why: `Works from there are listed under ${place}.`} : {}),
      },
    ]
  })
  const exhibitions = museum.exhibitions.filter(({title}) => named(title))
  const works = museum.works
    .filter(({title, makers}) => named(title) || namesToFind(makers).some(named))
    .sort(byAge)

  const could: {only: Only; isWhole: boolean}[] = [
    ...found.map(({concept: theme, whole}) => ({
      only: {kind: 'theme' as const, theme},
      isWhole: whole === true,
    })),
    ...places.map(({place, isWhole: whole}) => ({
      only: {kind: 'place' as const, place},
      isWhole: whole,
    })),
    ...exhibitions.map((exhibition) => ({
      only: {kind: 'exhibition' as const, exhibition},
      isWhole: isWhole(exhibition.title),
    })),
  ]
  // A name in full is what was meant, and not something that has it as one of its words.
  const whole = could.filter((one) => one.isWhole)
  const all = [
    ...could.map((one) => one.only),
    ...works.map((work) => ({kind: 'work' as const, work})),
  ]
  const meant = whole.length > 0 ? whole.map((one) => one.only) : all
  const only = meant.length === 1 ? meant[0] : undefined
  return {
    themes: found.map((one) => {
      // By a hidden name, only what was typed is said again, and not the name it matched.
      const why = one.by === 'hidden' ? `“${typed}” leads here.` : explain(one)
      return {theme: one.concept, ...(why ? {why} : {})}
    }),
    places: places.map(({place, works: from, why}) => ({
      place,
      works: from,
      ...(why ? {why} : {}),
    })),
    exhibitions,
    works,
    ...(only ? {only} : {}),
  }
}
