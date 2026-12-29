import type {Concept} from './vocabulary.ts'
import {listed} from './words-for.ts'
import {nameKeys, tellingWords, words} from './words.ts'

/**
 * #### Names
 * Finding a term by what someone types: by its own name, its other names, or its hidden ones.
 */
export type Named = {
  concept: Concept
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

/** #### Find Named: the terms that what was typed names, the best match first. */
export function findNamed(concepts: readonly Concept[], typed: string): Named[] {
  const whole = nameKeys(typed)
  const telling = tellingWords(words(typed)).flatMap(({key, parts}) => parts ?? [key])
  if (telling.length === 0) return []
  const terms = concepts.map((concept) => ({concept, names: namesOf(concept)}))
  const found = (concept: Concept, {by, name}: Names): Named => ({
    concept,
    by,
    ...(by === 'other' ? {names: [name]} : {}),
  })

  // A whole name first, then every word in one name. The better kind of name leads in each.
  const ranked = terms.flatMap(({concept, names}) => {
    const best = names
      .flatMap((one) => {
        const how = HOW.indexOf(one.by)
        if (nameKeys(one.name).some((key) => whole.includes(key)))
          return [{one, rank: how, whole: true}]
        if (telling.some((word) => word.length < SHORTEST) && telling.length === 1) return []
        if (!telling.every((word) => one.keys.some(starts(word)))) return []
        // The term's own name says more than another, and the start of one more than its end.
        return [
          {one, rank: 10 + 2 * how + (starts(telling[0])(one.keys[0]) ? 0 : 1), whole: false},
        ]
      })
      .sort((a, b) => a.rank - b.rank)[0]
    if (!best) return []
    const term = found(concept, best.one)
    return [{rank: best.rank, term: best.whole ? {...term, whole: true as const} : term}]
  })
  if (ranked.length > 0) return ranked.sort((a, b) => a.rank - b.rank).map(({term}) => term)
  if (telling.length < 2) return []

  // Then the words across one term's names, when no single name has them all.
  const across = terms.flatMap(({concept, names}): Named[] => {
    if (!telling.every((word) => names.some(({keys}) => keys.some(starts(word))))) return []
    const others = names.filter(
      ({by, keys}) => by === 'other' && telling.some((word) => keys.some(starts(word))),
    )
    return [
      others.length > 0
        ? {concept, by: 'other', names: others.map(({name}) => name)}
        : {concept, by: 'hidden'},
    ]
  })
  if (across.length > 0) return across

  // Last, the terms that share the most words with it, and which other names have them.
  const partly = terms.map(({concept, names}) => {
    const has = ({keys}: Names) => telling.some((word) => keys.includes(word))
    const others = names.filter((one) => one.by === 'other' && has(one)).map(({name}) => name)
    const inOwn = names.some((one) => one.by === 'name' && has(one))
    return {
      term: {
        concept,
        by: 'part',
        ...(others.length > 0 && !inOwn ? {names: others} : {}),
      } as Named,
      shares: telling.filter((word) => names.some(({keys}) => keys.includes(word))).length,
    }
  })
  const most = Math.max(...partly.map(({shares}) => shares))
  return most === 0 ? [] : partly.filter(({shares}) => shares === most).map(({term}) => term)
}

/** Whether a name has every word typed, for things found by their own names alone. */
export const isNamed = (typed: string) => {
  const telling = tellingWords(words(typed)).flatMap(({key, parts}) => parts ?? [key])
  return (name: string) => {
    const keys = words(name).flatMap(({key, parts}) => [key, ...(parts ?? [])])
    return telling.length > 0 && telling.every((word) => keys.some(starts(word)))
  }
}

/** #### Explain: why a term was offered, by its other names. **A hidden name is never said.** */
export const explain = ({concept, names = []}: Pick<Named, 'concept' | 'names'>) =>
  names.length === 0
    ? undefined
    : names.length === 1
      ? `${names[0]} is another name for ${concept.label}.`
      : `${listed(names)} are other names for ${concept.label}.`
