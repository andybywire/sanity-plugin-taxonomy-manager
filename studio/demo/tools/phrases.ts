/** A text to compare, in paragraphs: a run of words doesn't count across two of them. */
export type Text = {
  id: string
  paragraphs: readonly string[]
  /** A concept's text. Two concepts aren't compared: "X is a kind of Y that…" repeats by design. */
  concept?: boolean
}

export type SharedPhrase = {first: string; second: string; phrase: string}

/** The shortest run of shared words that counts: Human Past's rule. */
export const PHRASE_WORDS = 6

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
  type Place = {text: string; concept: boolean; words: string[]; at: number}
  const seen = new Map<string, Place[]>()
  const longest = new Map<string, SharedPhrase & {length: number}>()
  for (const {id, paragraphs, concept = false} of texts) {
    const added: [string, Place][] = []
    for (const paragraph of paragraphs) {
      const list = words(paragraph)
      for (let at = 0; at + PHRASE_WORDS <= list.length; at++) {
        const key = list.slice(at, at + PHRASE_WORDS).join(' ')
        for (const place of seen.get(key) ?? []) {
          if (concept && place.concept) continue
          let length = PHRASE_WORDS
          while (
            at + length < list.length &&
            place.at + length < place.words.length &&
            list[at + length] === place.words[place.at + length]
          )
            length += 1
          const pair = `${place.text}\n${id}`
          if (length > (longest.get(pair)?.length ?? 0)) {
            const phrase = list.slice(at, at + length).join(' ')
            longest.set(pair, {first: place.text, second: id, phrase, length})
          }
        }
        added.push([key, {text: id, concept, words: list, at}])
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
