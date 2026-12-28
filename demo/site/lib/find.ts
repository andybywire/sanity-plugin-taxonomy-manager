import {QUESTIONS, type Question} from '../settings.ts'
import type {Collection, Shop} from './shop.ts'
import type {Concept} from './vocabulary.ts'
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
        if (nameKeys(one.name).some((key) => whole.includes(key))) return [{one, rank: how}]
        if (telling.some((word) => word.length < SHORTEST) && telling.length === 1) return []
        if (!telling.every((word) => one.keys.some(starts(word)))) return []
        // The term's own name says more than another, and the start of one more than its end.
        return [{one, rank: 10 + 2 * how + (starts(telling[0])(one.keys[0]) ? 0 : 1)}]
      })
      .sort((a, b) => a.rank - b.rank)[0]
    return best ? [{rank: best.rank, term: found(concept, question, best.one)}] : []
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

/** #### Find Collections: those with every word typed in their names, for "toothpaste". */
export function findCollections(
  {collections}: Pick<Shop, 'collections'>,
  typed: string,
): Collection[] {
  const telling = tellingWords(words(typed)).flatMap(({key, parts}) => parts ?? [key])
  return telling.length === 0
    ? []
    : collections.filter(({title}) => {
        const keys = words(title).flatMap(({key, parts}) => [key, ...(parts ?? [])])
        return telling.every((word) => keys.some(starts(word)))
      })
}
