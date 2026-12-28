import {QUESTIONS, type Question} from '../settings.ts'
import {tagFor, type Guide, type Product, type Shop, type Tagged} from './shop.ts'
import {param, type SearchParams} from './view.ts'
import {descendants, type Concept} from './vocabulary.ts'

/**
 * #### Sentence
 * What a shopper has asked for: a concept in each blank they've filled, and whether to leave out
 * anything with added scent. It lives in the address, so a sentence can be shared.
 */
export type Sentence = {
  choices: Readonly<Partial<Record<Question, Concept>>>
  /** A fact about the ingredients, not a tag, so it's a switch and not a blank. */
  noScent: boolean
}

export const EMPTY_SENTENCE: Sentence = {choices: {}, noScent: false}

/** One thing that can be dropped from a sentence: a blank's choice, or the scent switch. */
export type Choice = Question | 'scent'

export function readSentence(
  params: SearchParams,
  {answers}: Pick<Shop, 'answers'>,
): {sentence: Sentence; unknown: string[]} {
  const unknown: string[] = []
  const choices: Partial<Record<Question, Concept>> = {}
  for (const question of QUESTIONS) {
    const slug = param(params, question)
    if (!slug) continue
    const concept = answers[question].concepts.find((one) => one.slug === slug)
    if (concept) choices[question] = concept
    else unknown.push(slug)
  }
  return {sentence: {choices, noScent: param(params, 'scent') === 'none'}, unknown}
}

export const sentenceParams = ({choices, noScent}: Sentence): Record<string, string> => ({
  ...Object.fromEntries(
    QUESTIONS.flatMap((question) => {
      const concept = choices[question]
      return concept ? [[question, concept.slug]] : []
    }),
  ),
  ...(noScent ? {scent: 'none'} : {}),
})

/** The sentence with one blank filled, or emptied. */
export const withChoice = (
  {choices, noScent}: Sentence,
  question: Question,
  concept: Concept | undefined,
): Sentence => ({choices: {...choices, [question]: concept}, noScent})

/** What a sentence has that can be dropped, in its own order. */
export const chosen = ({choices, noScent}: Sentence): Choice[] => [
  ...QUESTIONS.filter((question) => choices[question]),
  ...(noScent ? (['scent'] as const) : []),
]

const without = ({choices, noScent}: Sentence, drop: readonly Choice[]): Sentence => ({
  choices: Object.fromEntries(
    Object.entries(choices).filter(([question]) => !drop.includes(question as Question)),
  ),
  noScent: noScent && !drop.includes('scent'),
})

const fits = (one: Tagged, choices: Sentence['choices'], questions: readonly Question[]) =>
  questions.every((question) => {
    const concept = choices[question]
    return !concept || tagFor(one, question, concept) !== undefined
  })

const productFits = (product: Product, {choices, noScent}: Sentence) =>
  (!noScent || product.scent.is === 'none added') && fits(product, choices, QUESTIONS)

/** How far a thing is from being mainly about the choices: 0 when each is its first tag. */
const distance = (one: Tagged, {choices}: Sentence) =>
  QUESTIONS.reduce((sum, question) => {
    const concept = choices[question]
    if (!concept) return sum
    const at = one.tags[question].indexOf(concept)
    return sum + (at === 0 ? 0 : at > 0 ? 1 : 2)
  }, 0)

const closestFirst = <One extends Tagged>(list: One[], sentence: Sentence): One[] =>
  list
    .map((one) => ({one, away: distance(one, sentence)}))
    .sort((a, b) => a.away - b.away || a.one.title.localeCompare(b.one.title, 'en'))
    .map(({one}) => one)

/** #### Fitting: the products a sentence describes, those most about it first. */
export const fitting = ({products}: Pick<Shop, 'products'>, sentence: Sentence): Product[] =>
  closestFirst(
    products.filter((product) => productFits(product, sentence)),
    sentence,
  )

/** The blanks a guide can answer. No guide has a routine step. */
const GUIDE_QUESTIONS = ['help', 'made', 'stand'] as const

/**
 * #### Fitting Guides
 * The guides about every filled blank that a guide can answer. None when only a step is chosen,
 * since then nothing about a guide says that it fits.
 */
export const fittingGuides = ({guides}: Pick<Shop, 'guides'>, sentence: Sentence): Guide[] =>
  GUIDE_QUESTIONS.some((question) => sentence.choices[question])
    ? closestFirst(
        guides.filter((guide) => fits(guide, sentence.choices, GUIDE_QUESTIONS)),
        sentence,
      )
    : []

export type Option = {
  concept: Concept
  /** How many products choosing it would leave, with the rest of the sentence as it is. */
  count: number
}

/** #### Count With: how many products a sentence would have with one blank changed. */
export const countWith = (
  {products}: Pick<Shop, 'products'>,
  sentence: Sentence,
  question: Question,
  concept: Concept,
): number => {
  const next = withChoice(sentence, question, concept)
  return products.filter((product) => productFits(product, next)).length
}

/** #### Count No Scent: how many products a sentence would have with the scent switch on. */
export const countNoScent = ({products}: Pick<Shop, 'products'>, sentence: Sentence): number =>
  products.filter((product) => productFits(product, {...sentence, noScent: true})).length

/**
 * #### Options For
 * What can fill a blank, each with its count. A vocabulary with levels has a group for each top
 * concept, which can be chosen too. A flat one has a single group, in its scheme's own order.
 */
export function optionsFor(
  shop: Pick<Shop, 'products' | 'answers'>,
  sentence: Sentence,
  question: Question,
): {top?: Option; options: Option[]}[] {
  const option = (concept: Concept): Option => ({
    concept,
    count: countWith(shop, sentence, question, concept),
  })
  const {tops, concepts} = shop.answers[question]
  const placed = new Set(tops.flatMap((top) => [top, ...descendants(top)]))
  const loose = concepts.filter((concept) => !placed.has(concept))
  const alone = [...tops.filter(({narrower}) => narrower.length === 0), ...loose]
  return [
    ...tops
      .filter(({narrower}) => narrower.length > 0)
      .map((top) => ({
        top: option(top),
        options: concepts.filter((concept) => descendants(top).has(concept)).map(option),
      })),
    ...(alone.length > 0 ? [{options: alone.map(option)}] : []),
  ]
}

export type Drop = {drop: Choice[]; count: number; sentence: Sentence}

/** Every way to pick `size` of some things, in order. */
export const combinations = <One>(list: readonly One[], size: number): One[][] =>
  size === 0
    ? [[]]
    : list.flatMap((one, at) =>
        combinations(list.slice(at + 1), size - 1).map((rest) => [one, ...rest]),
      )

/**
 * #### Drops
 * What a sentence could lose, and how many products each would give. When nothing fits, it drops
 * as few choices as will find something: one if that's enough, then two. When something does,
 * only a choice whose loss would add to it. Never everything, which is only starting again.
 */
export function drops(shop: Pick<Shop, 'products'>, sentence: Sentence): Drop[] {
  const all = chosen(sentence)
  const now = fitting(shop, sentence).length
  for (let size = 1; size < all.length; size++) {
    const found = combinations(all, size)
      .map((drop): Drop => {
        const next = without(sentence, drop)
        return {drop, count: fitting(shop, next).length, sentence: next}
      })
      .filter(({count}) => count > now)
      .sort((a, b) => b.count - a.count)
    if (found.length > 0 || now > 0) return found
  }
  return []
}
