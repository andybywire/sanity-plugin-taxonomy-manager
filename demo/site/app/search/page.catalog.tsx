import type {Metadata} from 'next'
import Link from 'next/link'

import {Found} from '../../components/catalog/Found.tsx'
import {itemPath} from '../../components/catalog/links.ts'
import {Behind, Page} from '../../components/catalog/Page.tsx'
import {Entries, Row, SubjectLink, type Entry} from '../../components/catalog/Rows.tsx'
import {branches} from '../../lib/branch.ts'
import type {Item} from '../../lib/catalog.ts'
import {listJsonLd} from '../../lib/catalog-jsonld.ts'
import {search, topicsNamedLike, type Reason, type Result} from '../../lib/search.ts'
import {param, readView, viewHref, type SearchParams} from '../../lib/view.ts'
import {tellingWords, words} from '../../lib/words.ts'
import {listed} from '../../lib/words-for.ts'
import {KINDS} from '../../settings.ts'
import {getCatalog, settings} from '../catalog-data.ts'

type Props = {searchParams: Promise<SearchParams>}

export async function generateMetadata({searchParams}: Props): Promise<Metadata> {
  const query = param(await searchParams, 'q').trim()
  return {title: query ? `Search: ${query}` : 'Search'}
}

const NAMES = {program: 'Programs', course: 'Courses', person: 'People'} as const
const WHERE = {title: 'the title', description: 'the title or description', text: 'the page'}

const explainReason = (reason: Reason) => {
  if (reason.kind === 'words') return `Found the words in ${WHERE[reason.where]}`
  return reason.tag === reason.topic
    ? `Tagged ${reason.tag.label}`
    : `Tagged ${reason.tag.label}, a narrower subject than ${reason.topic.label}`
}

export default async function SearchPage({searchParams}: Props) {
  const params = await searchParams
  const query = param(params, 'q').trim()
  const only = KINDS.find((kind) => kind === param(params, 'type'))
  const view = readView(params)
  const catalog = await getCatalog(view)
  const results = search(catalog, query)
  const {parts, onlyVocabulary} = results
  const filter = <R extends {article: Item}>(list: R[]) =>
    only ? list.filter(({article}) => article.kind === only) : list
  const plain = filter(results.plain)
  const known = filter(results.vocabulary)
  const added = known.filter(({article}) => onlyVocabulary.has(article)).length
  const found = parts.flatMap(({topics}) => topics)
  const concepts = found.map(({concept}) => concept)
  const others = parts.filter(({topics}) => topics.length === 0).flatMap((part) => part.words)
  const alike = concepts.length === 0 ? topicsNamedLike(catalog.vocabulary, query).slice(0, 6) : []
  const typed = words(query)
  const skipped = tellingWords(typed).length < typed.length
  const own = {...(query ? {q: query} : {}), ...(only ? {type: only} : {})}
  const data = listJsonLd(
    'SearchResultsPage',
    {
      name: query ? `Search: ${query}` : 'Search',
      url: query ? `/search?${new URLSearchParams(own)}` : '/search',
      about: concepts,
      path: itemPath,
    },
    catalog.vocabulary,
  )

  const things = only ? settings.kinds[only].names[1] : 'programs, courses or people'
  const names = listed(concepts.map(({label}) => label))
  const entries = (list: Result<Item>[], mark = false): Entry[] =>
    list.map(({article, reasons}) => ({
      item: article,
      why: [...new Set(reasons.map(explainReason))].join('. '),
      ...(mark && onlyVocabulary.has(article)
        ? {reason: <span className="only-here">Only found here</span>}
        : {}),
    }))
  const explainKnown =
    added > 0
      ? plain.length > 0
        ? `The same, and ${added} more by subject.`
        : 'Found by subject alone.'
      : concepts.length === 0
        ? 'No subject is called exactly this, so the two are the same.'
        : 'The same, with those tagged with the subject first.'

  return (
    <Page
      view={view}
      here={{path: '/search', params: own}}
      data={data}
      query={query}
      filter={only ? {type: only} : {}}
    >
      <header className="title-block is-search">
        <h1>{query ? <>“{query}”</> : 'Search'}</h1>
      </header>
      {!query && (
        <Row name="Try" id="try">
          <p>
            Type a subject, a name or a course code in the box above. Or try one of these, to see
            what the vocabulary adds:
          </p>
          <ul className="examples">
            {settings.trySearches.map((example) => (
              <li key={example}>
                <Link href={viewHref('/search', view, {q: example})}>{example}</Link>
              </li>
            ))}
          </ul>
        </Row>
      )}
      {query && (
        <>
          {found.length > 0 && <Found subjects={found} view={view} />}
          {found.length > 0 && others.length > 0 && (
            <p className="summary is-small">
              Results must also have {others.length === 1 ? 'the word' : 'the words'}{' '}
              {listed(others.map(({text}) => `“${text}”`))}.
            </p>
          )}
          {alike.length > 0 && (
            <nav className="alike" aria-labelledby="alike">
              <h2 id="alike">Subjects with these words in a name</h2>
              <ul className="subject-links">
                {alike.map((concept) => (
                  <li key={concept.id}>
                    <SubjectLink concept={concept} view={view} />
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <nav className="filter" aria-label="Show only">
            <ul>
              {([undefined, ...KINDS] as const).map((kind) => (
                <li key={kind ?? 'all'}>
                  <Link
                    href={viewHref('/search', view, {q: query, ...(kind ? {type: kind} : {})})}
                    aria-current={kind === only ? 'true' : undefined}
                  >
                    {kind ? NAMES[kind] : 'Everything'}{' '}
                    <span>
                      {kind
                        ? results.vocabulary.filter(({article}) => article.kind === kind).length
                        : results.vocabulary.length}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="two-ways">
            <section aria-labelledby="plain">
              <h2 id="plain">
                <span className="big-count">{plain.length}</span> By keyword
              </h2>
              <p className="two-ways-about">
                Pages with {typed.length > 1 ? 'every word' : 'the word'} you typed
                {skipped && ', apart from the most common ones'}.
              </p>
              {plain.length === 0 ? (
                <p className="none">
                  No {things} {only ? 'have' : 'with'}{' '}
                  {typed.length > 1 ? 'all of these words' : 'this word'}.
                </p>
              ) : (
                <Entries view={view} entries={entries(plain)} />
              )}
            </section>
            <section className="is-known" aria-labelledby="known">
              <h2 id="known">
                <span className="big-count">{known.length}</span> With the vocabulary
              </h2>
              <p className="two-ways-about">{explainKnown}</p>
              {known.length === 0 ? (
                <p className="none">
                  {concepts.length > 0
                    ? `No ${things} on ${names}${others.length > 0 ? ' with those words' : ''}.`
                    : 'Nothing here either. Try fewer words, or another name for it.'}
                </p>
              ) : (
                <Entries view={view} entries={entries(known, true)} />
              )}
            </section>
          </div>
        </>
      )}
      <Behind
        view={view}
        treeTitle="Where these subjects sit in the vocabulary"
        tree={branches(catalog.vocabulary, concepts)}
        data={data}
        about={concepts}
      />
    </Page>
  )
}
