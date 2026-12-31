/** Words too common to search for, unless they're all there is. */
const COMMON = new Set(
  `a about after all an and any are as at be been before but by can could did do does for from get
  had has have how i if in into is it its me my of on or our should so than that the their them
  then there these they this those to was we were what when where which who why will with would
  you your`.split(/\s+/),
)

/**
 * A word as it's compared: plurals and singulars alike, by one rough rule on both sides. "Foodies"
 * can't be told from "berries," so a "foodie" is compared as a "foody."
 */
const singular = (word: string) => {
  if (word.length <= 3 || /(ss|us|is)$/.test(word)) return word
  // "Pies" is short enough to be a "pie."
  if (word.length > 4 && /ies$/.test(word)) return `${word.slice(0, -3)}y`
  if (/ie$/.test(word)) return `${word.slice(0, -2)}y`
  if (/(ch|sh|ss|x|z)es$/.test(word)) return word.slice(0, -2)
  return word.endsWith('s') ? word.slice(0, -1) : word
}

const clean = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    // "Alzheimer's" is searched for as "alzheimers", so an apostrophe closes up.
    .replace(/['’]/g, '')

const JOINED = /[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu

export type Word = {
  /** As typed. */
  text: string
  /** As compared. A hyphen closes up: "X-ray" is `xray`. */
  key: string
  /** A hyphenated word's own words, so "heart-attack" finds "heart attack" too. */
  parts?: string[]
}

/** #### Words: a text's words, in order, each hyphenated one whole. */
export const words = (text: string): Word[] =>
  (clean(text).match(JOINED) ?? []).map((word) => ({
    text: word,
    key: singular(word.replaceAll('-', '')),
    ...(word.includes('-') ? {parts: word.split('-').map(singular)} : {}),
  }))

/** #### Word Keys: every form a text's words can be found by, a hyphenated one's parts included. */
export const wordKeys = (text: string): string[] =>
  words(text).flatMap(({text: word, key}) =>
    word.includes('-') ? [key, ...word.split('-').map(singular)] : [key],
  )

/** #### Name Keys: the ways a topic's name can be typed, as strings of words. */
export const nameKeys = (name: string): string[] => [
  ...new Set([
    words(name)
      .map(({key}) => key)
      .join(' '),
    words(name.replaceAll('-', ' '))
      .map(({key}) => key)
      .join(' '),
  ]),
]

/** Whether every word is too common to say anything: "the," "of the." */
export const isCommon = (text: string) => words(text).every(({text: word}) => COMMON.has(word))

/** #### Telling Words: the words worth searching for. All of them, if every one is common. */
export function tellingWords(list: readonly Word[]): Word[] {
  const telling = list.filter(({text}) => !COMMON.has(text))
  return telling.length > 0 ? telling : [...list]
}
