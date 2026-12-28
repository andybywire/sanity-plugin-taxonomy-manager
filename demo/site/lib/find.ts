import {QUESTIONS, type Question} from '../settings.ts'
import {countWith, EMPTY_SENTENCE, type Sentence} from './sentence.ts'
import type {Collection, Product, Shop} from './shop.ts'
import type {Concept} from './vocabulary.ts'
import {listed} from './words-for.ts'
import {nameKeys, tellingWords, words} from './words.ts'

/**
 * #### Find Terms
 * What a typed word offers: the terms it names, by their own names, their other names, or their
 * hidden ones. This is the shop's search, and it looks only at the four vocabularies.
 */
export type FoundTerm = {
  concept: Concept
  question: Question
  /** How it was found. `part` shares only some of the words typed. */
  by: 'name' | 'other' | 'hidden' | 'part'
  /** What was typed is the whole of a name, and not only a word in one. */
  whole?: true
  /** The other names that matched. **Never a hidden one:** those hold misspellings and brands. */
  names?: string[]
}

/** Shorter than this, a word is an abbreviation, and has to be a whole name: "BO". */
const SHORTEST = 3

/** Whether a word in a name is what's typed, or starts with it, as it will while typing. */
const starts = (typed: string) => (key: string) =>
  typed.length < SHORTEST ? key === typed : key.startsWith(typed)

type Names = {name: string; by: 'name' | 'other' | 'hidden'; keys: string[]}

const namesOf = ({label, altLabels, hiddenLabels}: Concept): Names[] =>
  (
    [
      ['name', [label]],
      ['other', altLabels],
      ['hidden', hiddenLabels],
    ] as const
  ).flatMap(([by, names]) =>
    names.map((name) => ({
      name,
      by,
      // A hyphenated name's own words count too: "free" finds Fragrance-Free.
      keys: words(name).flatMap(({key, parts}) => [key, ...(parts ?? [])]),
    })),
  )

const HOW = ['name', 'other', 'hidden'] as const

export function findTerms(
  {answers}: Pick<Shop, 'answers'>,
  typed: string,
  among: readonly Question[] = QUESTIONS,
): FoundTerm[] {
  const whole = nameKeys(typed)
  const telling = tellingWords(words(typed)).flatMap(({key, parts}) => parts ?? [key])
  if (telling.length === 0) return []
  const terms = among.flatMap((question) =>
    answers[question].concepts.map((concept) => ({question, concept, names: namesOf(concept)})),
  )
  const found = (concept: Concept, question: Question, {by, name}: Names): FoundTerm => ({
    concept,
    question,
    by,
    ...(by === 'other' ? {names: [name]} : {}),
  })

  // A whole name first, then every word in one name. The better kind of name leads in each.
  const ranked = terms.flatMap(({question, concept, names}) => {
    const best = names
      .flatMap((one) => {
        const how = HOW.indexOf(one.by)
        if (nameKeys(one.name).some((key) => whole.includes(key))) return [{one, rank: how, whole: true}]
        if (telling.some((word) => word.length < SHORTEST) && telling.length === 1) return []
        if (!telling.every((word) => one.keys.some(starts(word)))) return []
        // The term's own name says more than another, and the start of one more than its end.
        return [{one, rank: 10 + 2 * how + (starts(telling[0])(one.keys[0]) ? 0 : 1), whole: false}]
      })
      .sort((a, b) => a.rank - b.rank)[0]
    if (!best) return []
    const term = found(concept, question, best.one)
    return [{rank: best.rank, term: best.whole ? {...term, whole: true as const} : term}]
  })
  if (ranked.length > 0) return ranked.sort((a, b) => a.rank - b.rank).map(({term}) => term)
  if (telling.length < 2) return []

  // Then the words across one term's names, when no single name has them all.
  const across = terms.flatMap(({question, concept, names}): FoundTerm[] => {
    if (!telling.every((word) => names.some(({keys}) => keys.some(starts(word))))) return []
    const others = names.filter(
      ({by, keys}) => by === 'other' && telling.some((word) => keys.some(starts(word))),
    )
    return [
      others.length > 0
        ? {concept, question, by: 'other', names: others.map(({name}) => name)}
        : {concept, question, by: 'hidden'},
    ]
  })
  if (across.length > 0) return across

  // Last, the terms that share the most words with it, and which other names have them.
  const partly = terms.map(({question, concept, names}) => {
    const has = ({keys}: Names) => telling.some((word) => keys.includes(word))
    const others = names.filter((one) => one.by === 'other' && has(one)).map(({name}) => name)
    const inOwn = names.some((one) => one.by === 'name' && has(one))
    return {
      term: {
        concept,
        question,
        by: 'part',
        ...(others.length > 0 && !inOwn ? {names: others} : {}),
      } as FoundTerm,
      shares: telling.filter((word) => names.some(({keys}) => keys.includes(word))).length,
    }
  })
  const most = Math.max(...partly.map(({shares}) => shares))
  return most === 0 ? [] : partly.filter(({shares}) => shares === most).map(({term}) => term)
}

/** Whether a name has every word typed, for things found by their own names alone. */
const isNamed = (typed: string) => {
  const telling = tellingWords(words(typed)).flatMap(({key, parts}) => parts ?? [key])
  return (name: string) => {
    const keys = words(name).flatMap(({key, parts}) => [key, ...(parts ?? [])])
    return telling.length > 0 && telling.every((word) => keys.some(starts(word)))
  }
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

/** #### Explain: why a term was offered, by its other names. **A hidden name is never said.** */
export const explain = ({concept, names = []}: FoundTerm): string | undefined =>
  names.length === 0
    ? undefined
    : names.length === 1
      ? `${names[0]} is another name for ${concept.label}.`
      : `${listed(names)} are other names for ${concept.label}.`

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
