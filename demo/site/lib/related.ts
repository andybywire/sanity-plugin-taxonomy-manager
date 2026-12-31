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
  /** Its strongest link's place, by {@link rankLink}. */
  rank: number
  score: number
}

/**
 * #### Rarity
 * From near 0 for a topic most articles are under to 1 for a topic only one has. It counts the
 * articles beneath a topic too, so a broad one is never rare.
 */
export function rarity<Item extends Article>(
  library: Pick<Library<Item>, 'articles' | 'within'>,
  concept: Concept,
): number {
  const total = library.articles.length
  if (total < 2) return 1
  return Math.log(total / Math.max(1, library.within(concept).length)) / Math.log(total)
}

/**
 * #### Link Topics
 * The strongest link between two topics, or none. Top topics never link anything: two articles
 * both about Conditions have nothing in common worth saying.
 */
export function linkTopics<Item extends Article>(
  library: Pick<Library<Item>, 'articles' | 'within'>,
  mine: Concept,
  theirs: Concept,
): TopicLink | null {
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

/** Whether two topics' parent says little about them, being right under a top topic itself. */
const isBroad = ({kind, through}: TopicLink) =>
  kind === 'siblings' && through.broader.some(({isTop}) => isTop)

/**
 * #### Rank Link
 * A link's place among all there could be, the lowest the strongest. In four steps:
 *
 * 1. A shared topic that at least one of the articles is mainly about, both before one.
 * 2. Another link between what both are mainly about, unless their parent is broad.
 * 3. A shared topic that's minor in both.
 * 4. Everything else, by how many of the two topics are minor.
 *
 * Within a step, the kinds keep the order of {@link LINK_KINDS}.
 *
 * @param minor - how many of the link's two topics aren't their article's primary one
 */
function rankLink(link: TopicLink, minor: number): number {
  const kind = LINK_KINDS.indexOf(link.kind)
  if (link.kind === 'shared') return minor < 2 ? minor : 10
  if (minor === 0 && !isBroad(link)) return 2 + kind
  return 20 + minor * 10 + kind
}

/**
 * #### Related Articles
 * The articles most like one, by their topics alone. What each is mainly about comes first, so
 * Underactive Thyroid leads with Overactive Thyroid, not with an article that also mentions
 * fatigue. Between links as strong, rarer topics count for more, and so do more of them.
 *
 * With no link there's no article, so there can be fewer than `limit`, or none.
 */
export function relatedArticles(library: Library, article: Article, limit = 4): RelatedArticle[] {
  return library.articles
    .flatMap((other): RelatedArticle[] => {
      if (other === article) return []
      const rank = (link: TopicLink) =>
        rankLink(
          link,
          Number(link.mine !== article.primary) + Number(link.theirs !== other.primary),
        )
      const ranked = article.topics
        .flatMap((mine) =>
          other.topics.flatMap((theirs) => linkTopics(library, mine, theirs) ?? []),
        )
        .map((link) => ({link, rank: rank(link), rarity: rarity(library, link.through)}))
        .sort((a, b) => a.rank - b.rank || b.rarity - a.rarity)
      if (ranked.length === 0) return []
      const [strongest] = ranked
      const score = ranked
        .filter((one) => one.rank === strongest.rank)
        .reduce((sum, one) => sum + one.rarity, 0)
      return [{article: other, link: strongest.link, rank: strongest.rank, score}]
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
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
