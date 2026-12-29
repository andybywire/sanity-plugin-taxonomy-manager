import {WAYS} from '../settings.ts'
import {MONTHS, type Month} from './season.ts'
import type {Guide, Travel} from './travel.ts'
import {param, type SearchParams} from './view.ts'
import type {Concept, Vocabulary} from './vocabulary.ts'

/**
 * #### Year
 * What's been chosen on the year: when to go, why, how it's done, and where. Each is one thing or
 * nothing, and a guide has to fit them all. The address holds them: `?when=october&for=hiking`.
 */
export type Choices = {when?: Month; for?: Concept; how?: Concept; in?: string}
export type Asked = keyof Choices

/** In the order they're read out. */
export const ASKED = ['when', 'for', 'how', 'in'] as const satisfies readonly Asked[]

/** A place's or a month's name, as an address has it: "United States" is `united-states`. */
export const slugged = (name: string): string =>
  name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const countriesIn = ({guides}: Pick<Travel, 'guides'>): string[] =>
  [...new Set(guides.map(({country}) => country).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'en'),
  )

/** #### Fits: whether a guide is everything that's been chosen. */
export const fits = (guide: Guide, choices: Choices): boolean =>
  (choices.when === undefined || guide.season.months.includes(choices.when)) &&
  WAYS.every((way) => !choices[way] || guide.tags[way].includes(choices[way])) &&
  (choices.in === undefined || guide.country === choices.in)

export const fitting = ({guides}: Pick<Travel, 'guides'>, choices: Choices): Guide[] =>
  guides.filter((guide) => fits(guide, choices))

/** The things that have been chosen. */
export const chosen = (choices: Choices): Asked[] =>
  ASKED.filter((asked) => choices[asked] !== undefined)

/** The choices without some of them. */
export const without = (choices: Choices, drop: readonly Asked[]): Choices =>
  Object.fromEntries(Object.entries(choices).filter(([asked]) => !drop.includes(asked as Asked)))

/** A vocabulary's terms in its scheme's order, and then any that it isn't in. */
const termsOf = ({tops, concepts}: Vocabulary) => [...tops, ...concepts.filter(({isTop}) => !isTop)]

/** Something to choose, with how many guides that would leave, with everything else as it is. */
export type Option<Value> = {value: Value; count: number; isChosen: boolean}

const optionsAmong = <Value extends Month | Concept>(
  travel: Pick<Travel, 'guides'>,
  choices: Choices,
  asked: Asked,
  values: readonly Value[],
): Option<Value>[] =>
  values.map((value) => ({
    value,
    count: fitting(travel, {...choices, [asked]: value}).length,
    isChosen: choices[asked] === value,
  }))

export const monthOptions = (travel: Pick<Travel, 'guides'>, choices: Choices): Option<Month>[] =>
  optionsAmong(
    travel,
    choices,
    'when',
    MONTHS.map((_, month) => month),
  )

export const termOptions = (
  travel: Pick<Travel, 'guides' | 'vocabularies'>,
  choices: Choices,
  way: 'for' | 'how',
): Option<Concept>[] => optionsAmong(travel, choices, way, termsOf(travel.vocabularies[way]))

/** The choices as address parameters. */
export const choiceParams = (choices: Choices): Record<string, string> => ({
  ...(choices.when === undefined ? {} : {when: MONTHS[choices.when].toLowerCase()}),
  ...(choices.for ? {for: choices.for.slug} : {}),
  ...(choices.how ? {how: choices.how.slug} : {}),
  ...(choices.in === undefined ? {} : {in: slugged(choices.in)}),
})

/** #### Read Choices: what an address asks for, and any of it that isn't there to choose. */
export function readChoices(
  params: SearchParams,
  travel: Pick<Travel, 'guides' | 'vocabularies'>,
): {choices: Choices; unknown: string[]} {
  const values: Record<Asked, (slug: string) => Month | Concept | string | undefined> = {
    when: (slug) => {
      const month = MONTHS.findIndex((name) => slugged(name) === slug)
      return month < 0 ? undefined : month
    },
    for: (slug) => travel.vocabularies.for.bySlug.get(slug),
    how: (slug) => travel.vocabularies.how.bySlug.get(slug),
    in: (slug) => countriesIn(travel).find((country) => slugged(country) === slug),
  }
  const unknown: string[] = []
  const choices = Object.fromEntries(
    ASKED.flatMap((asked) => {
      const slug = param(params, asked).trim().slice(0, 80)
      if (!slug) return []
      const value = values[asked](slug)
      if (value === undefined) unknown.push(slug)
      return value === undefined ? [] : [[asked, value]]
    }),
  ) as Choices
  return {choices, unknown}
}

export type Drop = {drop: Asked[]; choices: Choices; count: number}

/**
 * #### Drops
 * What to let go of when nothing fits, with how many guides each would give: any one choice, or
 * any two if no one is enough, and so on. The most guides come first.
 */
export function drops(travel: Pick<Travel, 'guides'>, choices: Choices): Drop[] {
  const all = chosen(choices)
  const pick = (from: readonly Asked[], size: number): Asked[][] =>
    size === 0
      ? [[]]
      : from.flatMap((one, at) => pick(from.slice(at + 1), size - 1).map((more) => [one, ...more]))
  for (let size = 1; size < all.length; size++) {
    const found = pick(all, size)
      .map((drop) => {
        const left = without(choices, drop)
        return {drop, choices: left, count: fitting(travel, left).length}
      })
      .filter(({count}) => count > 0)
      .sort((a, b) => b.count - a.count)
    if (found.length > 0) return found
  }
  return []
}

/** A country as a sentence has it: "the United States". */
export const theCountry = (country: string): string =>
  `${/^United /.test(country) ? 'the ' : ''}${country}`
export const inCountry = (country: string): string => `in ${theCountry(country)}`

/**
 * #### Said
 * The choices in words, to follow "guides": "for Hiking with Trail Care in Japan in October".
 */
export const said = (choices: Choices): string =>
  [
    choices.for && `for ${choices.for.label}`,
    choices.how && `with ${choices.how.label}`,
    choices.in && inCountry(choices.in),
    choices.when !== undefined && `in ${MONTHS[choices.when]}`,
  ]
    .filter(Boolean)
    .join(' ')
