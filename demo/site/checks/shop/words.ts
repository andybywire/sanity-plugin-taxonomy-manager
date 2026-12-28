/**
 * #### Words People Type
 * Fifteen things a shopper might type into the sentence, and the term each should offer first.
 * **Written before the feature was built,** and not changed to suit it. A miss may be a gap in
 * the vocabulary's names, in the matching, or in this list.
 */
export type TypedWord = {
  typed: string
  /** The concept to offer first, by the last part of its address. `null` where none should be. */
  offers: string | null
  /** Concepts that would be a mistake to offer at all. */
  not?: readonly string[]
  why: string
}

export const typedWords: readonly TypedWord[] = [
  {typed: 'dandruff', offers: 'flaky-scalp', why: 'Another name, and the one people use'},
  {typed: 'dandruf', offers: 'flaky-scalp', why: 'A common misspelling'},
  {
    typed: 'BO',
    offers: 'body-odor',
    not: ['cleanse', 'botanicals', 'built-to-last'],
    why: 'Short for body odor. Two letters mustn’t match the start of any word',
  },
  {typed: 'shea', offers: 'shea-butter', why: 'Half of the name'},
  {typed: 'unscented', offers: 'fragrance-free', why: 'Another name'},
  {typed: 'pimples', offers: 'breakouts', why: 'Another name, more exact than the term'},
  {typed: 'split ends', offers: 'dry-hair', why: 'Another name that shares no word with the term'},
  {typed: 'chaped lips', offers: 'chapped-lips', why: 'A misspelling at the start of the name'},
  {typed: 'chalk', offers: 'calcium-carbonate', why: 'The everyday name for a technical one'},
  {typed: 'zero waste', offers: 'plastic-free', why: 'The start of another name'},
  {
    typed: 'greasy hair',
    offers: 'oily-scalp',
    not: ['oily-skin'],
    why: 'Another name, where the obvious mistake is the other oily one',
  },
  {
    typed: 'coffee teeth',
    offers: 'surface-stains',
    not: ['coffee-grounds'],
    why: 'Two words found in two of its other names. Coffee as an ingredient is a different thing',
  },
  {typed: 'face wash', offers: 'cleanse', why: 'A thing, where the vocabulary has an action'},
  {
    typed: 'mint',
    offers: 'peppermint',
    why: 'Another name, and the end of the term’s own. A match inside a word isn’t enough by itself',
  },
  {
    typed: 'lavender',
    offers: null,
    why: 'In several products, but no vocabulary has it. Saying so beats offering something near',
  },
]
