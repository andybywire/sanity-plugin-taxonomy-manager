import {autoTagItemTags, buildCatalog} from '../lib/catalog.ts'
import {autoTagTags, buildLibrary, type Article, type Library} from '../lib/library.ts'
import {findWords, readQuery, search} from '../lib/search.ts'
import {readAutoTagRun, readCatalog, readLibrary} from '../lib/source.ts'
import {buildVocabulary, type RawConcept} from '../lib/vocabulary.ts'
import {tellingWords, wordKeys, words} from '../lib/words.ts'
import {sites} from '../settings.ts'
import {searchChecks as catalogChecks} from './catalog/queries.ts'
import {searchChecks as libraryChecks} from './queries.ts'

/**
 * What each part of a taxonomy adds to search: the patient library's and the university's fifteen
 * checked searches, run eight ways. A measure, and not a target. `--each` lists every search.
 * The results, and what they can't show, are in `search-comparison.md`, in the demos' notes.
 */
type Searchable = Pick<Library, 'vocabulary' | 'articles'>
type Way = (query: string) => Article[]
type Check = {query: string; finds: readonly string[]; never?: readonly string[]; kind?: string}

const each = process.argv.includes('--each')
const fullText = ({title, description, text}: Article) => `${title} ${description} ${text}`

/** A value worked out once for each article. */
function kept<Value>(work: (article: Article) => Value) {
  const known = new Map<Article, Value>()
  return (article: Article): Value => {
    if (!known.has(article)) known.set(article, work(article))
    return known.get(article)!
  }
}
const keysOf = kept((article) => new Set(wordKeys(fullText(article))))
const flatText = kept((article) => ` ${wordKeys(fullText(article)).join(' ')} `)

/** How many letters to add, drop, change or swap to turn one word into another. */
function typos(a: string, b: string): number {
  const cost = Array.from({length: a.length + 1}, (_, i) =>
    Array.from({length: b.length + 1}, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      cost[i][j] = Math.min(
        cost[i - 1][j] + 1,
        cost[i][j - 1] + 1,
        cost[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        cost[i][j] = Math.min(cost[i][j], cost[i - 2][j - 2] + 1)
    }
  return cost[a.length][b.length]
}

/**
 * **A stand-in for a hosted search, and not a test of one.** A typed word matches the start of a
 * word, or one a typo away at 4 letters and two at 8, which are Algolia's defaults. The first
 * letter has to be right.
 */
const isNear = (typed: string, word: string) =>
  word.startsWith(typed) ||
  (typed.length >= 4 &&
    word[0] === typed[0] &&
    Math.abs(word.length - typed.length) <= 2 &&
    typos(typed, word) <= (typed.length >= 8 ? 2 : 1))

const tolerant =
  ({articles}: Searchable): Way =>
  (query) => {
    const typed = tellingWords(words(query))
    return articles.filter((article) =>
      typed.every(({key}) => [...keysOf(article)].some((word) => isNear(key, word))),
    )
  }

/** The vocabulary's names as a list of synonyms, a topic's narrower ones too, and no tags. */
const synonyms =
  (library: Searchable): Way =>
  (query) => {
    const parts = readQuery(library.vocabulary, query)
    const plain = new Set(search(library, query).plain.map(({article}) => article))
    const says = (article: Article, name: string) => {
      const phrase = words(name)
        .map(({key}) => key)
        .join(' ')
      return phrase !== '' && flatText(article).includes(` ${phrase} `)
    }
    return library.articles.filter(
      (article) =>
        plain.has(article) ||
        (parts.length > 0 &&
          parts.every(
            (part) =>
              findWords(article, tellingWords(part.words)) !== null ||
              part.topics
                .flatMap(({concept, narrower}) => [concept, ...narrower])
                .flatMap(({label, altLabels, hiddenLabels}) => [
                  label,
                  ...altLabels,
                  ...hiddenLabels,
                ])
                .some((name) => says(article, name)),
          )),
    )
  }

const known =
  (library: Searchable): Way =>
  (query) =>
    search(library, query).vocabulary.map(({article}) => article)

/** The eight ways, given a site built with its concepts edited, and with AutoTag's tags or not. */
function waysFrom(
  build: (edit: (concept: RawConcept) => RawConcept, autotag?: boolean) => Searchable,
) {
  const full = build((concept) => concept)
  const ways: Record<string, Way> = {
    Keyword: (query) => search(full, query).plain.map(({article}) => article),
    'Keyword, allowing typos and partial words': tolerant(full),
    'Names as a synonym list, no tags': synonyms(full),
    'Tags, preferred labels only': known(
      build((concept) => ({...concept, altLabel: [], hiddenLabel: []})),
    ),
    'Tags, no hidden labels': known(build((concept) => ({...concept, hiddenLabel: []}))),
    'Tags, no hierarchy': known(build((concept) => ({...concept, broader: []}))),
    "Everything, AutoTag's unreviewed tags": known(build((concept) => concept, true)),
    'Everything, reviewed tags': known(full),
  }
  return {full, ways}
}

function report(
  name: string,
  {full, ways}: ReturnType<typeof waysFrom>,
  checks: readonly Check[],
  idOf: (article: Article) => string,
) {
  const {concepts} = full.vocabulary
  const count = (names: 'altLabels' | 'hiddenLabels') =>
    concepts.reduce((sum, concept) => sum + concept[names].length, 0)
  const lengths = full.articles
    .map((article) => fullText(article).split(/\s+/).length)
    .sort((a, b) => a - b)
  console.log(
    `\n== ${name}: ${full.articles.length} pages of about ${lengths[Math.floor(lengths.length / 2)]} words, ` +
      `${concepts.length} concepts, ${count('altLabels')} alternate and ${count('hiddenLabels')} hidden labels`,
  )
  for (const [way, run] of Object.entries(ways)) {
    const results = checks.map(({query, finds, never = [], kind}) => {
      const shown = run(query)
        .map(idOf)
        .filter((id) => !kind || id.startsWith(`${kind}/`))
      return {
        query,
        wanted: finds.length,
        found: finds.filter((id) => shown.includes(id)).length,
        shown: shown.length,
        wrong: never.filter((id) => shown.includes(id)).length,
      }
    })
    const total = (key: 'wanted' | 'found' | 'shown' | 'wrong') =>
      results.reduce((sum, result) => sum + result[key], 0)
    const empty = results.filter(({wanted, found}) => wanted > 0 && found === 0).length
    console.log(
      `${way}: ${total('found')} of ${total('wanted')} wanted, ${total('shown')} shown, ` +
        `${total('wrong')} that shouldn't be. ${empty} searches found none of theirs`,
    )
    if (each)
      for (const {query, wanted, found, shown, wrong} of results)
        console.log(
          `     "${query}": ${found} of ${wanted}, ${shown} shown${wrong ? `, ${wrong} wrong` : ''}`,
        )
  }
}

const {health, university} = sites
const [articles, articleRun, catalog, catalogRun] = await Promise.all([
  readLibrary(health),
  readAutoTagRun(health),
  readCatalog(university),
  readAutoTagRun(university),
])

report(
  'The patient library',
  waysFrom((edit, autotag) => {
    const vocabulary = buildVocabulary(
      articles.scheme,
      articles.concepts.map(edit),
      health.conceptPrefix,
    )
    return buildLibrary(
      vocabulary,
      articles.articles,
      autotag ? autoTagTags(articleRun, vocabulary, health.article) : undefined,
    )
  }),
  libraryChecks,
  ({slug}) => slug,
)

report(
  'The university',
  waysFrom((edit, autotag) => {
    const vocabulary = buildVocabulary(
      catalog.scheme,
      catalog.concepts.map(edit),
      university.conceptPrefix,
    )
    return buildCatalog(
      vocabulary,
      catalog.items,
      university,
      autotag ? autoTagItemTags(catalogRun, vocabulary, university) : undefined,
    )
  }),
  catalogChecks,
  (article) => `${'kind' in article ? article.kind : ''}/${article.slug}`,
)
