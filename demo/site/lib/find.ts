import {QUESTIONS, type Question} from '../settings.ts'
import {explain, findNamed, isNamed, type Named} from './names.ts'
import {countWith, EMPTY_SENTENCE, type Sentence} from './sentence.ts'
import type {Collection, Product, Shop} from './shop.ts'
import type {Concept} from './vocabulary.ts'

export {explain}

export type FoundTerm = Named & {question: Question}

/**
 * #### Find Terms
 * What a typed word offers: the terms it names, by their own names, their other names, or their
 * hidden ones. This is the shop's search, and it looks only at the four vocabularies.
 */
export function findTerms(
  {answers}: Pick<Shop, 'answers'>,
  typed: string,
  among: readonly Question[] = QUESTIONS,
): FoundTerm[] {
  const questionOf = new Map(
    among.flatMap((question) =>
      answers[question].concepts.map((concept) => [concept, question] as const),
    ),
  )
  return findNamed([...questionOf.keys()], typed).map((found) => ({
    ...found,
    question: questionOf.get(found.concept)!,
  }))
}

/** #### Find Collections: those with every word typed in their names, for "toothpaste". */
export const findCollections = (
  {collections}: Pick<Shop, 'collections'>,
  typed: string,
): Collection[] => {
  const named = isNamed(typed)
  return collections.filter(({title}) => named(title))
}

/** A certification, and how many products have it. **A fact on each, and not a tag.** */
export type FoundCertification = {name: string; count: number}

export type Found = {
  terms: FoundTerm[]
  collections: Collection[]
  certifications: FoundCertification[]
  products: Product[]
  /** The one term it has to mean, which Enter fills in. Only where that would leave something. */
  only?: FoundTerm
}

/**
 * #### Find All
 * Everything that what was typed finds: terms first, since they're what fills a blank, then kinds
 * of product, certifications, and products by name.
 *
 * @param open - the open blank. One match there is enough, whatever fits the others.
 */
export function findAll(
  shop: Pick<Shop, 'answers' | 'products' | 'collections'>,
  typed: string,
  {sentence = EMPTY_SENTENCE, open}: {sentence?: Sentence; open?: Question} = {},
): Found {
  const named = isNamed(typed)
  const collections = findCollections(shop, typed)
  const products = shop.products.filter(({title}) => named(title))
  const certifications = [...new Set(shop.products.flatMap((one) => one.certifications))]
    .filter(named)
    .sort()
    .map((name) => ({
      name,
      count: shop.products.filter((one) => one.certifications.includes(name)).length,
    }))
  const all = findTerms(shop, typed)
  // Something with that name is what was meant, and not a term that shares a word with it.
  const isWhole = collections.length + products.length + certifications.length > 0
  const terms = isWhole ? all.filter(({by}) => by !== 'part') : all

  const inOpen = terms.filter(({question}) => question === open)
  const meant = inOpen.length > 0 ? inOpen : terms
  // "Olive Oil" is that, though Olive Oil Soap is another name for something else. A term's own
  // name counts before another term's other one.
  const whole = meant.filter((term) => term.whole)
  const own = whole.filter(({by}) => by === 'name')
  const could = own.length > 0 ? own : whole.length > 0 ? whole : meant
  const [first] = could
  const isOnly =
    could.length === 1 &&
    first.by !== 'part' &&
    countWith(shop, sentence, first.question, first.concept) > 0
  return {terms, collections, certifications, products, ...(isOnly ? {only: first} : {})}
}

/**
 * #### Why Filled
 * Why Enter filled a blank with a term. `undefined` if what was typed doesn't find it, since the
 * address may say anything.
 */
export function whyFilled(
  shop: Pick<Shop, 'answers'>,
  typed: string,
  concept: Concept,
): string | undefined {
  const found = findTerms(shop, typed).find((one) => one.concept === concept && one.by !== 'part')
  return found && (explain(found) ?? `“${typed}” found ${concept.label}.`)
}
