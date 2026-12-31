import type {Article, Library} from './library.ts'
import {ancestors, descendants, type Concept, type Vocabulary} from './vocabulary.ts'
import {nameKeys, tellingWords, wordKeys, words, type Word} from './words.ts'

/** How a topic was named in a search. */
export type NamedBy = 'label' | 'other' | 'hidden'

export type FoundTopic = {
  concept: Concept
  by: NamedBy
  /** The name that matched, as the vocabulary spells it. **None for a hidden one,** ever. */
  name?: string
  narrower: Concept[]
}

/** One part of a search: a topic's name, or a word on its own. */
export type Part = {words: Word[]; topics: FoundTopic[]}

/** Why the vocabulary's column has an article. */
export type Reason =
  | {kind: 'topic'; topic: Concept; tag: Concept}
  | {kind: 'words'; where: 'title' | 'description' | 'text'}

export type Result<Item extends Article = Article> = {
  article: Item
  reasons: Reason[]
  score: number
}

export type SearchResults<Item extends Article = Article> = {
  parts: Part[]
  plain: Result<Item>[]
  vocabulary: Result<Item>[]
  /** Those plain search missed. */
  onlyVocabulary: ReadonlySet<Item>
}

type Name = Omit<FoundTopic, 'narrower'>
type NameIndex = {names: Map<string, Name[]>; longest: number}

const NAMED_BY: readonly NamedBy[] = ['label', 'other', 'hidden']
const nameIndexes = new WeakMap<Vocabulary, NameIndex>()

function nameIndex(vocabulary: Vocabulary): NameIndex {
  const known = nameIndexes.get(vocabulary)
  if (known) return known
  const names: NameIndex['names'] = new Map()
  let longest = 1
  for (const concept of vocabulary.concepts) {
    const all: [NamedBy, string[]][] = [
      ['label', [concept.label]],
      ['other', concept.altLabels],
      ['hidden', concept.hiddenLabels],
    ]
    for (const [by, list] of all)
      for (const name of list)
        for (const key of nameKeys(name)) {
          if (!key) continue
          longest = Math.max(longest, key.split(' ').length)
          const found = names.get(key) ?? []
          if (found.some((entry) => entry.concept === concept)) continue
          names.set(key, [...found, {concept, by, ...(by === 'hidden' ? {} : {name})}])
        }
  }
  // Where two topics share a name, the one it's the proper name of wins.
  for (const [key, found] of names) {
    const best = Math.min(...found.map(({by}) => NAMED_BY.indexOf(by)))
    names.set(
      key,
      found.filter(({by}) => NAMED_BY.indexOf(by) === best),
    )
  }
  const index = {names, longest}
  nameIndexes.set(vocabulary, index)
  return index
}

/**
 * #### Read Query
 * A search as its parts: the topics it names, longest name first so that "heat stroke" isn't
 * Stroke, and what's left as words. Matches whole words, whatever their capitals or plurals.
 */
export function readQuery(vocabulary: Vocabulary, query: string): Part[] {
  const typed = words(query)
  const {names, longest} = nameIndex(vocabulary)
  const parts: Part[] = []
  let loose: Word[] = []
  const endLoose = () => {
    parts.push(...loose.map((word) => ({words: [word], topics: []})))
    loose = []
  }
  for (let at = 0; at < typed.length;) {
    let length = Math.min(longest, typed.length - at)
    let found: Name[] | undefined
    for (; length > 0; length--) {
      const slice = typed.slice(at, at + length)
      found = names.get(slice.map(({key}) => key).join(' '))
      if (found) break
    }
    if (found) {
      endLoose()
      parts.push({
        words: typed.slice(at, at + length),
        topics: found.map((name) => ({...name, narrower: narrowerOf(name.concept)})),
      })
      at += length
    } else {
      loose.push(typed[at])
      at += 1
    }
  }
  endLoose()

  const telling = new Set(tellingWords(typed))
  return parts.filter((part) => part.topics.length > 0 || part.words.some((w) => telling.has(w)))
}

/**
 * #### Topics Named Like
 * The topics with every word of a search somewhere in one of their names, for a search that
 * names none: "blood pressure" isn't a topic, and High Blood Pressure is. Only names the site
 * may show. They're offered as links, and add nothing to the results.
 */
export function topicsNamedLike(vocabulary: Vocabulary, query: string): Concept[] {
  const wanted = tellingWords(words(query)).map(({key}) => key)
  if (wanted.length === 0) return []
  return vocabulary.concepts.filter(({label, altLabels}) =>
    [label, ...altLabels].some((name) => {
      const keys = new Set(wordKeys(name))
      return wanted.every((key) => keys.has(key))
    }),
  )
}

/** #### Explain Topic: how a search came to a topic, in plain words. */
export function explainTopic({concept, by, name}: FoundTopic): string {
  if (by === 'hidden') return `Showing results for ${concept.label}.`
  if (by === 'other') return `${name} is another name for ${concept.label}.`
  return `${concept.label} is a topic in this library.`
}

const narrowerOf = (concept: Concept) =>
  [...descendants(concept)].sort((a, b) => a.label.localeCompare(b.label, 'en'))

type TextIndex = {title: Set<string>; description: Set<string>; text: Map<string, number>}
const textIndexes = new WeakMap<Article, TextIndex>()

function textIndex(article: Article): TextIndex {
  const known = textIndexes.get(article)
  if (known) return known
  const text = new Map<string, number>()
  for (const key of wordKeys(article.text)) text.set(key, (text.get(key) ?? 0) + 1)
  const index = {
    title: new Set(wordKeys(article.title)),
    description: new Set(wordKeys(article.description)),
    text,
  }
  textIndexes.set(article, index)
  return index
}

type WordMatch = {where: 'title' | 'description' | 'text'; score: number}

/** Whether an article has a word, the most telling place it's in, and how much that counts. */
function findWord(article: Article, {key, parts}: Word): WordMatch | null {
  const {title, description, text} = textIndex(article)
  const times = text.get(key) ?? 0
  const score =
    (title.has(key) ? 6 : 0) + (description.has(key) ? 3 : 0) + (times ? 1 + Math.log(times) : 0)
  if (score > 0)
    return {where: title.has(key) ? 'title' : description.has(key) ? 'description' : 'text', score}
  return parts
    ? findWords(
        article,
        parts.map((part) => ({text: part, key: part})),
      )
    : null
}

const PLACES = ['title', 'description', 'text'] as const

/** An article found by words alone: it has to have every one. */
export function findWords(article: Article, list: readonly Word[]): WordMatch | null {
  const found = list.map((word) => findWord(article, word))
  if (found.length === 0 || found.some((match) => match === null)) return null
  const matches = found as WordMatch[]
  return {
    // The least telling place, since that's where the last of the words was.
    where: PLACES[Math.max(...matches.map(({where}) => PLACES.indexOf(where)))],
    score: matches.reduce((sum, match) => sum + match.score, 0) / matches.length,
  }
}

/** The tag that puts an article under a topic, and how much it says so. */
function findTag(article: Article, topic: Concept): {tag: Concept; score: number} | null {
  if (article.topics.includes(topic))
    return {tag: topic, score: article.primary === topic ? 60 : 40}
  const tag = article.topics.find((candidate) => ancestors(candidate).has(topic))
  return tag ? {tag, score: article.primary === tag ? 30 : 20} : null
}

const byScore = (a: Result, b: Result) =>
  b.score - a.score || a.article.title.localeCompare(b.article.title, 'en')

/**
 * #### Search
 * One search, two ways. **Plain** finds the articles with every word of it, whole words only.
 * **With the vocabulary,** a part that names a topic is also met by an article tagged with that
 * topic or a narrower one, so it finds everything plain search does, and more.
 */
export function search<Item extends Article>(
  library: Pick<Library<Item>, 'vocabulary' | 'articles'>,
  query: string,
): SearchResults<Item> {
  const parts = readQuery(library.vocabulary, query)
  const plainWords = tellingWords(words(query))

  const plain = library.articles
    .flatMap((article): Result<Item>[] => {
      const match = findWords(article, plainWords)
      return match
        ? [{article, reasons: [{kind: 'words', where: match.where}], score: match.score}]
        : []
    })
    .sort(byScore)
  const inPlain = new Map(plain.map((result) => [result.article, result]))

  const vocabulary = library.articles
    .flatMap((article): Result<Item>[] => {
      const reasons: Reason[] = []
      let score = 0
      let met = parts.length > 0
      for (const part of parts) {
        const tags = part.topics.flatMap(({concept}) => {
          const found = findTag(article, concept)
          return found ? [{...found, topic: concept}] : []
        })
        const inText = findWords(article, tellingWords(part.words))
        if (tags.length === 0 && !inText) {
          met = false
          break
        }
        for (const {tag, topic} of tags) reasons.push({kind: 'topic', topic, tag})
        if (tags.length === 0 && inText) reasons.push({kind: 'words', where: inText.where})
        score += Math.max(0, ...tags.map((tag) => tag.score)) + (inText?.score ?? 0)
      }
      if (met) return [{article, reasons, score}]
      // Every plain result is kept, even where a common word in a topic's name was left out.
      const kept = inPlain.get(article)
      return kept ? [kept] : []
    })
    .sort(byScore)

  return {
    parts,
    plain,
    vocabulary,
    onlyVocabulary: new Set(
      vocabulary.flatMap(({article}) => (inPlain.has(article) ? [] : [article])),
    ),
  }
}
