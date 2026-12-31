import {ancestors, type Concept, type Vocabulary} from './vocabulary.ts'

/** An article as the dataset has it, with its text in one string for search. */
export type RawArticle = {
  _id: string
  slug: string
  title: string
  shortDescription?: string | null
  text?: string | null
  tags?: (string | null)[] | null
  primaryTag?: string | null
  audience?: string[] | null
  sources?: {title?: string | null; url?: string | null}[] | null
}

export type Article = {
  id: string
  slug: string
  title: string
  description: string
  text: string
  /** Its topics, the primary one first. */
  topics: Concept[]
  primary: Concept | undefined
  audience: string[]
  sources: {title: string; url: string}[]
}

/** An article's tags by id, the primary one apart. */
export type Tags = {topics: string[]; primary?: string}

export type Library<Item extends Article = Article> = {
  vocabulary: Vocabulary
  articles: Item[]
  bySlug: ReadonlyMap<string, Item>
} & ByTopic<Item>

export type ByTopic<Item extends Article> = {
  /** The articles tagged with a concept itself, those it's the primary topic of first. */
  tagged: (concept: Concept) => Item[]
  /** The articles tagged with a concept or with anything beneath it. */
  within: (concept: Concept) => Item[]
}

const byTitle = (a: Article, b: Article) => a.title.localeCompare(b.title, 'en')

/**
 * #### Build Library
 * The articles with their topics, and how many each topic has.
 *
 * @param tagsOf - an article's tags, where they aren't its own: AutoTag's, or a fixture's
 */
export function buildLibrary(
  vocabulary: Vocabulary,
  raw: readonly RawArticle[],
  tagsOf: (article: RawArticle) => Tags = storedTags,
): Library {
  const articles = raw
    .filter(({slug, title}) => slug && title)
    .map((article): Article => {
      const tags = tagsOf(article)
      const find = (id: string) => vocabulary.byId.get(id) ?? []
      const primary = tags.primary ? vocabulary.byId.get(tags.primary) : undefined
      return {
        id: article._id,
        slug: article.slug,
        title: article.title,
        description: article.shortDescription ?? '',
        text: article.text ?? '',
        topics: [...new Set([...(primary ? [primary] : []), ...tags.topics.flatMap(find)])],
        primary,
        audience: article.audience ?? [],
        sources: (article.sources ?? []).flatMap(({title, url}) =>
          url ? [{title: title || url, url}] : [],
        ),
      }
    })
    .sort(byTitle)

  return {
    vocabulary,
    articles,
    bySlug: new Map(articles.map((article) => [article.slug, article])),
    ...byTopic(articles),
  }
}

/** #### By Topic: which articles each topic has, itself and beneath it, in the order given. */
export function byTopic<Item extends Article>(articles: readonly Item[]): ByTopic<Item> {
  const direct = new Map<Concept, Item[]>()
  const beneath = new Map<Concept, Item[]>()
  const add = (map: Map<Concept, Item[]>, concept: Concept, article: Item) => {
    const list = map.get(concept)
    if (list) list.push(article)
    else map.set(concept, [article])
  }
  for (const article of articles) {
    const all = new Set(article.topics)
    for (const topic of article.topics) {
      add(direct, topic, article)
      for (const broader of ancestors(topic)) all.add(broader)
    }
    for (const topic of all) add(beneath, topic, article)
  }
  for (const [concept, list] of direct)
    list.sort((a, b) => Number(b.primary === concept) - Number(a.primary === concept))

  return {
    tagged: (concept) => direct.get(concept) ?? [],
    within: (concept) => beneath.get(concept) ?? [],
  }
}

/** The tags an article has in the dataset: the ones a person reviewed. */
export function storedTags({tags, primaryTag}: RawArticle): Tags {
  return {
    topics: (tags ?? []).filter((id) => id !== null),
    ...(primaryTag ? {primary: primaryTag} : {}),
  }
}

/** What AutoTag's saved run gave each document, by `<type>/<slug>` and field, as topic names. */
export type AutoTagRun = {documents: Record<string, {given: Record<string, string[]>}>}

/** Topics' ids by their labels, leaving out any label there isn't now. */
export const idsOf = (vocabulary: Vocabulary, labels: readonly string[] = []): string[] =>
  labels.flatMap((label) => vocabulary.byLabel.get(label)?.id ?? [])

/**
 * #### AutoTag's Tags
 * The tags AutoTag gave an article, from its saved run. The run names topics by their labels, so
 * one renamed since isn't found, and is left out.
 */
export function autoTagTags(
  run: AutoTagRun,
  vocabulary: Vocabulary,
  fields: {type: string; tags: string; primaryTag: string},
): (article: {slug: string}) => Tags {
  const ids = (labels: string[] = []) => idsOf(vocabulary, labels)
  return ({slug}) => {
    const given = run.documents[`${fields.type}/${slug}`]?.given
    const [primary] = ids(given?.[fields.primaryTag])
    return {topics: ids(given?.[fields.tags]), ...(primary ? {primary} : {})}
  }
}

export type Comparison = {kept: Concept[]; added: Concept[]; removed: Concept[]}

/** #### Compare Tags: what the review kept of AutoTag's, added to them, and removed. */
export function compareTags(reviewed: readonly Concept[], given: readonly Concept[]): Comparison {
  return {
    kept: given.filter((concept) => reviewed.includes(concept)),
    added: reviewed.filter((concept) => !given.includes(concept)),
    removed: given.filter((concept) => !reviewed.includes(concept)),
  }
}

export type Nearby = {concept: Concept; how: 'broader' | 'narrower' | 'related' | 'beside'}

/**
 * #### Nearest Topics
 * For a topic with no articles: the closest ones that have some. One step away first, narrower,
 * related, then broader, and only then the topics beside it under the same broader one. A top
 * topic is offered only when there's nothing else, since it says so little.
 */
export function nearestWithArticles<Item extends Article>(
  library: Pick<Library<Item>, 'within'>,
  from: Concept,
  limit = 4,
): Nearby[] {
  const candidates: Nearby[] = [
    ...from.narrower.map((concept) => ({concept, how: 'narrower' as const})),
    ...from.related.map((concept) => ({concept, how: 'related' as const})),
    ...from.broader.map((concept) => ({concept, how: 'broader' as const})),
    ...from.broader
      .flatMap(({narrower}) => narrower)
      .map((concept) => ({concept, how: 'beside' as const})),
    // Two steps up, for a topic whose whole branch is empty.
    ...[...ancestors(from)].map((concept) => ({concept, how: 'broader' as const})),
  ]
  const seen = new Set([from])
  const near = candidates.filter(({concept}) => {
    if (seen.has(concept) || library.within(concept).length === 0) return false
    seen.add(concept)
    return true
  })
  const specific = near.filter(({concept}) => !concept.isTop)
  return (specific.length > 0 ? specific : near).slice(0, limit)
}
