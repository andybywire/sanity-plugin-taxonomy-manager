import type {Article, Library} from './library.ts'
import type {Concept} from './vocabulary.ts'

/** How two topics are linked, strongest first. */
export const LINK_KINDS = ['shared', 'broader', 'siblings', 'related'] as const
export type LinkKind = (typeof LINK_KINDS)[number]

export type TopicLink = {
  kind: LinkKind
  /** This article's topic. */
  mine: Concept
  /** The other article's topic. The same one when they share it. */
  theirs: Concept
  /** The topic that makes the link: the shared or broader one, or the parent of both. */
  through: Concept
}

export type RelatedArticle = {
  article: Article
  /** The strongest link, which gives the reason shown. */
  link: TopicLink
  score: number
}

/** How much more a link counts for each article it's the primary topic of. */
const PRIMARY = 1.5

/**
 * #### Rarity
 * From near 0 for a topic most articles are under to 1 for a topic only one has. It counts the
 * articles beneath a topic too, so a broad one is never rare.
 */
export function rarity(library: Library, concept: Concept): number {
  const total = library.articles.length
  if (total < 2) return 1
  return Math.log(total / Math.max(1, library.within(concept).length)) / Math.log(total)
}

/**
 * #### Link Topics
 * The strongest link between two topics, or none. Top topics never link anything: two articles
 * both about Conditions have nothing in common worth saying.
 */
export function linkTopics(library: Library, mine: Concept, theirs: Concept): TopicLink | null {
  if (mine.isTop || theirs.isTop) return null
  if (mine === theirs) return {kind: 'shared', mine, theirs, through: mine}
  if (mine.broader.includes(theirs)) return {kind: 'broader', mine, theirs, through: theirs}
  if (theirs.broader.includes(mine)) return {kind: 'broader', mine, theirs, through: mine}
  const [parent] = mine.broader
    .filter((broader) => !broader.isTop && theirs.broader.includes(broader))
    .sort((a, b) => rarity(library, b) - rarity(library, a))
  if (parent) return {kind: 'siblings', mine, theirs, through: parent}
  if (mine.related.includes(theirs)) return {kind: 'related', mine, theirs, through: theirs}
  return null
}

/**
 * #### Related Articles
 * The articles most like one, by their topics alone. **The kind of the strongest link comes
 * first,** so a shared topic always beats two that are only near each other. Among equals, more
 * links count for more, and so do rarer topics and those an article is mainly about: two on
 * insomnia beat two that mention fatigue. With no link there's no article, so there can be fewer
 * than `limit`, or none.
 */
export function relatedArticles(library: Library, article: Article, limit = 4): RelatedArticle[] {
  return library.articles
    .flatMap((other): RelatedArticle[] => {
      if (other === article) return []
      const weigh = ({mine, theirs, through}: TopicLink) =>
        rarity(library, through) *
        (mine === article.primary ? PRIMARY : 1) *
        (theirs === other.primary ? PRIMARY : 1)
      const strongest = (a: TopicLink, b: TopicLink) =>
        LINK_KINDS.indexOf(a.kind) - LINK_KINDS.indexOf(b.kind) || weigh(b) - weigh(a)
      const links = article.topics.flatMap((mine) => {
        const [best] = other.topics
          .flatMap((theirs) => linkTopics(library, mine, theirs) ?? [])
          .sort(strongest)
        return best ? [best] : []
      })
      if (links.length === 0) return []
      const [link] = links.sort(strongest)
      const alike = links.filter(({kind}) => kind === link.kind)
      return [{article: other, link, score: alike.reduce((sum, one) => sum + weigh(one), 0)}]
    })
    .sort(
      (a, b) =>
        LINK_KINDS.indexOf(a.link.kind) - LINK_KINDS.indexOf(b.link.kind) ||
        b.score - a.score ||
        a.article.title.localeCompare(b.article.title, 'en'),
    )
    .slice(0, limit)
}

/** #### Related Reason: why an article is listed, in plain words. */
export function relatedReason({kind, mine, theirs, through}: TopicLink): string {
  switch (kind) {
    case 'shared':
      return `Also about ${theirs.label}`
    case 'broader':
      return through === theirs
        ? `About ${theirs.label}, which includes ${mine.label}`
        : `About ${theirs.label}, part of ${mine.label}`
    case 'siblings':
      return `About ${theirs.label}. Like ${mine.label}, it’s part of ${through.label}`
    case 'related':
      return `About ${theirs.label}, related to ${mine.label}`
  }
}
