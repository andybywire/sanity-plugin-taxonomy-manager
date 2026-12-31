import type {Article, Library} from './library.ts'
import type {Concept, Vocabulary} from './vocabulary.ts'

/**
 * JSON-LD for each kind of page: what it's about, as defined terms with stable identifiers, so
 * another system can tell that two pages mean the same thing. An address on the site is given
 * relative, and is read against the page's own.
 *
 * It says nothing about medical review, because nobody has reviewed the articles.
 */
export type Json = string | number | Json[] | {[key: string]: Json}
export type JsonLd = {[key: string]: Json}

export const SKOS = 'http://www.w3.org/2004/02/skos/core#'

export const oneOrMore = (list: string[]): Json => (list.length === 1 ? list[0] : list)

/** A topic by its identifier and name. What any page says of one it isn't about. */
export const mention = ({iri, label}: Concept): JsonLd => ({'@id': iri, name: label})

/** A topic with enough to match it elsewhere: its code, its set, and the same one in MeSH. */
export function term(concept: Concept, {scheme}: Pick<Vocabulary, 'scheme'>): JsonLd {
  return {
    '@type': 'DefinedTerm',
    '@id': concept.iri,
    name: concept.label,
    termCode: concept.conceptId,
    inDefinedTermSet: scheme.iri,
    ...(concept.exactMatches.length > 0 ? {sameAs: oneOrMore(concept.exactMatches)} : {}),
  }
}

export function homeJsonLd(
  site: {name: string; welcome: string},
  {scheme, tops}: Vocabulary,
): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: site.name,
    description: site.welcome,
    url: '/',
    about: {
      '@type': 'DefinedTermSet',
      '@id': scheme.iri,
      name: scheme.title,
      hasDefinedTerm: tops.map((concept) => ({'@type': 'DefinedTerm', ...mention(concept)})),
    },
  }
}

/** A topic with everything the vocabulary says of it, for the page that's about it. */
export function wholeTerm(concept: Concept, vocabulary: Pick<Vocabulary, 'scheme'>): JsonLd {
  const links = (name: string, list: Concept[]) =>
    list.length > 0 ? {[`skos:${name}`]: list.map(mention)} : {}
  return {
    ...term(concept, vocabulary),
    '@type': ['DefinedTerm', 'skos:Concept'],
    ...(concept.definition ? {description: concept.definition} : {}),
    // The hidden labels stay hidden here too.
    ...(concept.altLabels.length > 0 ? {alternateName: oneOrMore(concept.altLabels)} : {}),
    ...links('broader', concept.broader),
    ...links('narrower', concept.narrower),
    ...links('related', concept.related),
  }
}

export function topicJsonLd(
  concept: Concept,
  library: Library,
  paths: {page: string; article: (article: Article) => string},
): JsonLd {
  const articles = library.within(concept)
  return {
    '@context': ['https://schema.org', {skos: SKOS}],
    '@type': 'CollectionPage',
    name: concept.label,
    url: paths.page,
    about: wholeTerm(concept, library.vocabulary),
    ...(articles.length > 0
      ? {
          hasPart: articles.map((article) => ({
            '@type': 'Article',
            headline: article.title,
            url: paths.article(article),
          })),
        }
      : {}),
  }
}

export function articleJsonLd(article: Article, {vocabulary}: Library, page: string): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    ...(article.description ? {description: article.description} : {}),
    url: page,
    ...(article.topics.length > 0
      ? {about: article.topics.map((concept) => term(concept, vocabulary))}
      : {}),
  }
}

export function searchJsonLd(query: string, topics: Concept[], vocabulary: Vocabulary): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'SearchResultsPage',
    name: query ? `Search: ${query}` : 'Search',
    url: query ? `/search?${new URLSearchParams({q: query})}` : '/search',
    ...(topics.length > 0 ? {about: topics.map((concept) => term(concept, vocabulary))} : {}),
  }
}

/** As text for a `script` element. `<` is escaped so no title can close the element early. */
export const jsonLdScript = (data: JsonLd): string =>
  JSON.stringify(data).replaceAll('<', '\\u003c')
