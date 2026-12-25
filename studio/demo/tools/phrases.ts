/** A text to compare, in paragraphs: a run of words doesn't count across two of them. */
export type Text = {
  id: string
  paragraphs: readonly string[]
  /**
   * Two texts of one group aren't compared: concepts, where "X is a kind of Y that…" repeats by
   * design, and records from outside, whose wording isn't ours.
   */
  group?: string
}

export type SharedPhrase = {first: string; second: string; phrase: string}

/** The shortest run of shared words that counts: Human Past's rule. */
export const PHRASE_WORDS = 6
/** And how many of its words must say something: "at the top of the page" is nobody's wording. */
const TELLING_WORDS = 3
const COMMON = new Set(
  (
    'a an and are as at be been before but by can could did do does down each every for from get had has ' +
    'have he her him his how if in into is it its last left more most next no not of off on one or other ' +
    'our out over own right same she side so some than that the their them then there these they this ' +
    'those through to top two under until up was way we were what when where which while who will with ' +
    'would you your bottom middle end first back front'
  ).split(' '),
)

const words = (paragraph: string) =>
  paragraph
    .toLowerCase()
    .replaceAll('’', "'")
    .match(/[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu) ?? []

/**
 * #### Shared Phrases
 * Every pair of texts that share six words in a row, with the longest run each pair shares. A
 * taxonomy that borrows its documents' wording would match on the wording, not the meaning, and
 * show nothing about AutoTag.
 */
export function sharedPhrases(texts: readonly Text[]): SharedPhrase[] {
  type Place = {text: string; group?: string; words: string[]; at: number}
  const seen = new Map<string, Place[]>()
  const longest = new Map<string, SharedPhrase & {length: number}>()
  for (const {id, paragraphs, group} of texts) {
    const added: [string, Place][] = []
    for (const paragraph of paragraphs) {
      const list = words(paragraph)
      for (let at = 0; at + PHRASE_WORDS <= list.length; at++) {
        const key = list.slice(at, at + PHRASE_WORDS).join(' ')
        for (const place of seen.get(key) ?? []) {
          if (group && group === place.group) continue
          let length = PHRASE_WORDS
          while (
            at + length < list.length &&
            place.at + length < place.words.length &&
            list[at + length] === place.words[place.at + length]
          )
            length += 1
          const pair = `${place.text}\n${id}`
          if (length > (longest.get(pair)?.length ?? 0)) {
            const run = list.slice(at, at + length)
            if (run.filter((word) => !COMMON.has(word)).length < TELLING_WORDS) continue
            const phrase = run.join(' ')
            longest.set(pair, {first: place.text, second: id, phrase, length})
          }
        }
        added.push([key, {text: id, group, words: list, at}])
      }
    }
    // Added once the text is read, so it's never compared with itself.
    for (const [key, place] of added) {
      const places = seen.get(key)
      if (places) places.push(place)
      else seen.set(key, [place])
    }
  }
  return [...longest.values()].map(({first, second, phrase}) => ({first, second, phrase}))
}
