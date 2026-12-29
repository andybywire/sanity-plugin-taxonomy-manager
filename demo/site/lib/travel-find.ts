import {WAYS, type Way} from '../settings.ts'
import {explain, findNamed, isNamed} from './names.ts'
import {MONTHS, type Month} from './season.ts'
import type {Guide, Travel} from './travel.ts'
import type {Concept} from './vocabulary.ts'
import {nameKeys} from './words.ts'
import {countriesIn, fitting, theCountry, type Asked, type Choices} from './year.ts'

/**
 * #### Offers
 * What a typed word finds: months, terms and countries, which can be chosen, and guides, which
 * can be opened.
 */
export type Choice = {
  asked: Asked
  choices: Choices
  /** The name of the thing to choose. */
  name: string
  /** What was typed is the whole of one of its names. */
  whole: boolean
  /** Why it was found, where its name doesn't say. **It never says a hidden name.** */
  why?: string
  /** How many guides choosing it leaves, with everything else as it is. */
  count: number
  /** How many it has by itself. */
  alone: number
  concept?: Concept
}
export type Offers = {
  choices: Choice[]
  guides: {guide: Guide; why?: string}[]
  /** The one thing it can mean, which Enter chooses. */
  only?: Choice | {guide: Guide}
}

export function findOffers(
  travel: Pick<Travel, 'guides' | 'vocabularies'>,
  typed: string,
  {
    chosen,
    countryNames,
  }: {chosen: Choices; countryNames: Readonly<Record<string, readonly string[]>>},
): Offers {
  const named = isNamed(typed)
  const wholes = nameKeys(typed)
  const isWhole = (name: string) => nameKeys(name).some((key) => wholes.includes(key))
  const choice = (
    asked: Asked,
    value: Month | Concept | string,
    more: Pick<Choice, 'name' | 'whole' | 'why' | 'concept'>,
  ): Choice => ({
    asked,
    choices: {[asked]: value},
    count: fitting(travel, {...chosen, [asked]: value}).length,
    alone: fitting(travel, {[asked]: value}).length,
    ...more,
  })

  const months = MONTHS.flatMap((name, month) =>
    named(name) ? [choice('when', month, {name, whole: isWhole(name)})] : [],
  )

  const wayOf = new Map<Concept, Way>(
    WAYS.flatMap((way) => travel.vocabularies[way].concepts.map((one) => [one, way] as const)),
  )
  // Some of the words isn't enough. "Eco travel" isn't every term with "travel" in it.
  const terms = findNamed([...wayOf.keys()], typed)
    .filter(({by}) => by !== 'part')
    .map((found) =>
      choice(wayOf.get(found.concept)!, found.concept, {
        name: found.concept.label,
        whole: found.whole === true,
        why: explain(found),
        concept: found.concept,
      }),
    )

  const countries = countriesIn(travel).flatMap((country) => {
    const other = (countryNames[country] ?? []).find(isWhole)
    if (!named(country) && !other) return []
    return [
      choice('in', country, {
        name: country,
        whole: other !== undefined || isWhole(country),
        ...(other ? {why: `The guides call it ${theCountry(country)}.`} : {}),
      }),
    ]
  })

  const guides = travel.guides
    .filter(({title, region}) => named(title) || named(region))
    // By name first, and the order of the year within each.
    .sort((a, b) => Number(named(b.title)) - Number(named(a.title)))
    .map((guide) => ({
      guide,
      ...(named(guide.title) ? {} : {why: `In ${guide.region}.`}),
    }))

  const choices = [...months, ...terms, ...countries]
  const whole = choices.filter((one) => one.whole)
  // A name in full is what was meant, and not something that has it as one of its words.
  const could = whole.length > 0 ? whole : choices
  const only =
    could.length === 1 && could[0].count > 0 && (whole.length > 0 || guides.length === 0)
      ? could[0]
      : choices.length === 0 && guides.length === 1
        ? {guide: guides[0].guide}
        : undefined
  return {choices, guides, ...(only ? {only} : {})}
}

/**
 * #### Why Chosen
 * What to say once a typed word has chosen something. `undefined` if the word doesn't find it,
 * since the address may say anything.
 */
export function whyChosen(offers: Offers, typed: string, choices: Choices): string | undefined {
  const found = offers.choices.find((one) => choices[one.asked] === one.choices[one.asked])
  return found && (found.why ?? `“${typed}” found ${found.name}.`)
}
