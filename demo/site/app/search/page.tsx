import type {Metadata} from 'next'
import Link from 'next/link'

import {ArticleList, type ArticleItem} from '../../components/ArticleList.tsx'
import {Frame} from '../../components/Frame.tsx'
import {TopicSign} from '../../components/Sign.tsx'
import {BehindThePage, JsonLdScript, WhyLabel} from '../../components/Why.tsx'
import {branches} from '../../lib/branch.ts'
import {searchJsonLd} from '../../lib/jsonld.ts'
import {nearestWithArticles} from '../../lib/library.ts'
import {
  explainTopic,
  search,
  topicsNamedLike,
  type FoundTopic,
  type Reason,
} from '../../lib/search.ts'
import {param, readView, viewHref, type SearchParams} from '../../lib/view.ts'
import {tellingWords, words} from '../../lib/words.ts'
import {listed} from '../../lib/words-for.ts'
import {getLibrary, settings} from '../data.ts'

type Props = {searchParams: Promise<SearchParams>}

export async function generateMetadata({searchParams}: Props): Promise<Metadata> {
  const query = param(await searchParams, 'q').trim()
  return {title: query ? `Search: ${query}` : 'Search'}
}

const WHERE = {
  title: 'the title',
  description: 'the title or description',
  text: 'the article',
} as const

const explainReason = (reason: Reason) => {
  if (reason.kind === 'words') return `Found the words in ${WHERE[reason.where]}`
  return reason.tag === reason.topic
    ? `Tagged ${reason.tag.label}`
    : `Tagged ${reason.tag.label}, a narrower topic than ${reason.topic.label}`
}

/** Narrower topics to name before saying how many more. */
const NAMED = 4

const explainNarrower = ({narrower}: FoundTopic) => {
  if (narrower.length === 0) return null
  const names = narrower.map(({label}) => label)
  const rest = names.length - NAMED
  return `Also looking under ${listed(rest > 1 ? [...names.slice(0, NAMED), `${rest} more narrower topics`] : names)}.`
}

export default async function SearchPage({searchParams}: Props) {
  const params = await searchParams
  const query = param(params, 'q').trim()
  const view = readView(params)
  const library = await getLibrary(view)
  const {parts, plain, vocabulary, onlyVocabulary} = search(library, query)
  const found = parts.flatMap(({topics}) => topics)
  const topics = found.map(({concept}) => concept)
  const others = parts.filter((part) => part.topics.length === 0).flatMap(({words}) => words)
  const alike = topics.length === 0 ? topicsNamedLike(library.vocabulary, query).slice(0, 6) : []
  const data = searchJsonLd(query, topics, library.vocabulary)
  const nearby =
    vocabulary.length === 0 && topics.length === 1
      ? topics.flatMap((topic) => nearestWithArticles(library, topic))
      : []

  const tagged = vocabulary.some(({reasons}) => reasons.some(({kind}) => kind === 'topic'))
  const names = listed(topics.map(({label}) => label))
  const noneAbout =
    topics.length > 1
      ? `No article is about all of these: ${names}.`
      : `No articles about ${names} yet.`
  const typed = words(query)
  const skipped = tellingWords(typed).length < typed.length
  const explainColumn =
    onlyVocabulary.size > 0
      ? plain.length > 0
        ? `The same, and ${onlyVocabulary.size} more by topic.`
        : 'Found by topic alone.'
      : topics.length === 0
        ? 'No topic is called exactly this, so the two are the same.'
        : tagged
          ? 'The same articles, with those on the topic first.'
          : vocabulary.length > 0
            ? `${noneAbout} These only have the words.`
            : 'Articles on the topic, or with the words.'

  const items = (list: typeof plain): ArticleItem[] =>
    list.map(({article, reasons}) => ({
      article,
      why: [...new Set(reasons.map(explainReason))].join('. '),
    }))

  return (
    <Frame view={view} here={{path: '/search', params: query ? {q: query} : {}}} query={query}>
      <JsonLdScript data={data} />
      <h1 className="search-title">{query ? <>Search: “{query}”</> : 'Search'}</h1>
      {!query && (
        <section className="block">
          <p>Type a condition, a symptom or a question in the box above. Or try one of these:</p>
          <ul className="examples">
            {settings.trySearches.map((example) => (
              <li key={example}>
                <Link href={viewHref('/search', view, {q: example})}>{example}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {query && (
        <>
          {found.length > 0 && (
            <section className="panel found" aria-label="Topics in this search">
              <div className="panel-face">
                {found.map((topic) => (
                  <div className="found-topic" key={topic.concept.id}>
                    <div>
                      <p className="found-name">{explainTopic(topic)}</p>
                      {explainNarrower(topic) && <p>{explainNarrower(topic)}</p>}
                    </div>
                    <TopicSign concept={topic.concept} view={view} library={library} />
                  </div>
                ))}
                {others.length > 0 && (
                  <p>
                    Articles must also have {others.length === 1 ? 'the word' : 'the words'}{' '}
                    {listed(others.map(({text}) => `“${text}”`))}.
                  </p>
                )}
              </div>
            </section>
          )}
          {/* On a phone the columns stack, so both counts come first. */}
          <nav className="counts" aria-label="Results">
            <a href="#plain">
              <span className="column-count">{plain.length}</span> by keyword
            </a>
            <a href="#known">
              <span className="column-count">{vocabulary.length}</span> with the vocabulary
            </a>
          </nav>
          {alike.length > 0 && (
            <nav className="alike" aria-labelledby="alike">
              <h2 id="alike">Topics with these words in a name</h2>
              <ul className="signs on-page">
                {alike.map((concept) => (
                  <li key={concept.id}>
                    <TopicSign concept={concept} view={view} library={library} />
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div className="columns">
            <section aria-labelledby="plain">
              <h2 id="plain">
                <span className="column-count">{plain.length}</span> Keyword search
              </h2>
              <p className="column-about">
                Articles with{' '}
                {parts.length > 1 || (parts[0]?.words.length ?? 0) > 1 ? 'every word' : 'the word'}{' '}
                you typed{skipped && ', apart from the most common ones'}.
              </p>
              {plain.length === 0 ? (
                <p className="none">
                  No article has {query.includes(' ') ? 'all of these words' : 'this word'}.
                </p>
              ) : (
                <ArticleList items={items(plain)} view={view} columns={1} />
              )}
            </section>
            <section aria-labelledby="known">
              <h2 id="known">
                <span className="column-count">{vocabulary.length}</span> Search with the vocabulary
              </h2>
              <p className="column-about">{explainColumn}</p>
              {vocabulary.length === 0 ? (
                <>
                  <p className="none">
                    {topics.length > 0
                      ? noneAbout
                      : 'Nothing here either. Try fewer words, or another name for it.'}
                  </p>
                  {nearby.length > 0 && (
                    <>
                      <p>The nearest topics that have some:</p>
                      <ul className="signs on-page">
                        {[...new Set(nearby.map(({concept}) => concept))]
                          .slice(0, 4)
                          .map((concept) => (
                            <li key={concept.id}>
                              <TopicSign concept={concept} view={view} library={library} />
                            </li>
                          ))}
                      </ul>
                    </>
                  )}
                </>
              ) : (
                <ArticleList
                  items={items(vocabulary).map((item) => ({
                    ...item,
                    ...(onlyVocabulary.has(item.article)
                      ? {reason: <span className="only-here">Only found here</span>}
                      : {}),
                  }))}
                  view={view}
                  columns={1}
                />
              )}
            </section>
          </div>
          {parts.length > 0 && found.length === 0 && (
            <WhyLabel view={view}>No topic in the vocabulary has a name in this search</WhyLabel>
          )}
        </>
      )}
      <BehindThePage
        view={view}
        treeTitle="Where these topics sit in the vocabulary"
        tree={branches(library.vocabulary, topics)}
        data={data}
        about={topics}
      />
    </Frame>
  )
}
