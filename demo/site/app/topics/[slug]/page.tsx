import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import type {CSSProperties} from 'react'

import {ArticleList, type ArticleItem} from '../../../components/ArticleList.tsx'
import {Frame} from '../../../components/Frame.tsx'
import {TopicSign} from '../../../components/Sign.tsx'
import {BehindThePage, JsonLdScript, WhyLabel} from '../../../components/Why.tsx'
import {branches} from '../../../lib/branch.ts'
import {editAttribute} from '../../../lib/edit.ts'
import {topicJsonLd} from '../../../lib/jsonld.ts'
import {nearestWithArticles, type Library, type Nearby} from '../../../lib/library.ts'
import {PLAIN_VIEW, param, readView, viewHref, type SearchParams} from '../../../lib/view.ts'
import {ancestors, type Concept} from '../../../lib/vocabulary.ts'
import {count, listed} from '../../../lib/words-for.ts'
import {articlePath, topicPath} from '../../../settings.ts'
import {getEditing, getLibrary} from '../../data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

/** Past this many, a list is cut and offers the rest. */
const SHOWN = 12

const findTopic = async (params: Props['params'], library: Library) => {
  const {slug} = await params
  return library.vocabulary.bySlug.get(decodeURIComponent(slug))
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const concept = await findTopic(params, await getLibrary(PLAIN_VIEW))
  return {title: concept?.label ?? 'No page here', description: concept?.definition}
}

const NEARBY: Record<Nearby['how'], (from: Concept) => string> = {
  narrower: ({label}) => `Narrower than ${label}`,
  related: ({label}) => `Related to ${label}`,
  broader: ({label}) => `Broader than ${label}`,
  beside: ({label}) => `Beside ${label}, under the same broader topic`,
}

export default async function TopicPage({params, searchParams}: Props) {
  const search = await searchParams
  const view = readView(search)
  const library = await getLibrary(view)
  const concept = await findTopic(params, library)
  if (!concept) notFound()

  const path = topicPath(concept.slug)
  const all = param(search, 'all') === 'on'
  const own = library.tagged(concept)
  const beneath = library.within(concept).filter((article) => !own.includes(article))
  const total = own.length + beneath.length
  const items: ArticleItem[] = [
    ...own.map((article) => ({article, why: 'Tagged with this topic'})),
    ...beneath.map((article) => {
      const tag = article.topics.find((topic) => ancestors(topic).has(concept))
      return {article, why: `Tagged ${tag?.label}, a narrower topic`}
    }),
  ]
  const shown = all ? items : items.slice(0, SHOWN)
  const ownShown = shown.slice(0, own.length)
  const beneathShown = shown.slice(own.length)
  const nearby = total === 0 ? nearestWithArticles(library, concept) : []

  const data = topicJsonLd(concept, library, {page: path, article: ({slug}) => articlePath(slug)})
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, concept.id, 'skosConcept')
  const longest = Math.max(...concept.label.split(/[\s-]/).map((word) => word.length))

  return (
    <Frame view={view} here={{path, ...(all ? {params: {all: 'on'}} : {})}}>
      <JsonLdScript data={data} />
      <section className="panel" aria-label={concept.label}>
        <p className="panel-tab">
          {total > 0 ? <a href="#articles">{count(total, 'article')}</a> : 'No articles yet'}
        </p>
        <div className="panel-face">
          {concept.broader.length > 0 && (
            <nav className="ways-up" aria-label="Broader topics">
              <ul>
                {concept.broader.map((broader) => (
                  <li key={broader.id}>
                    <TopicSign concept={broader} view={view} to="up" look="plain" />
                  </li>
                ))}
              </ul>
              <WhyLabel view={view}>
                {concept.broader.length > 1
                  ? `The vocabulary places ${concept.label} in ${concept.broader.length} branches`
                  : `The vocabulary places ${concept.label} here`}
              </WhyLabel>
            </nav>
          )}
          <h1 style={{'--longest': longest} as CSSProperties} data-sanity={edit('prefLabel')}>
            {concept.label}
          </h1>
          {concept.definition && (
            <p className="panel-lead" data-sanity={edit('definition')}>
              {concept.definition}
            </p>
          )}
          {concept.altLabels.length > 0 && (
            <p className="other-names" data-sanity={edit('altLabel')}>
              Also called {listed(concept.altLabels)}
            </p>
          )}
          {concept.narrower.length > 0 && (
            <nav className="ways-on" aria-labelledby="narrower">
              <h2 id="narrower">Narrower topics</h2>
              <WhyLabel view={view}>
                Placed under {concept.label} in the vocabulary. Each counts what’s beneath it too
              </WhyLabel>
              <ul className="signs">
                {concept.narrower.map((narrower) => (
                  <li key={narrower.id}>
                    <TopicSign concept={narrower} view={view} library={library} />
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {concept.related.length > 0 && (
            <nav className="ways-across" aria-labelledby="related">
              <h2 id="related">Related topics</h2>
              <WhyLabel view={view}>
                Marked as related in the vocabulary, across its branches
              </WhyLabel>
              <ul>
                {concept.related.map((related) => (
                  <li key={related.id}>
                    <TopicSign concept={related} view={view} look="plain" />
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      </section>

      <section className="block" id="articles" aria-labelledby="articles-title">
        {total === 0 ? (
          <>
            <h2 id="articles-title">No articles about {concept.label} yet</h2>
            {nearby.length > 0 && (
              <>
                <p>The nearest topics that have some:</p>
                <ul className="signs on-page">
                  {nearby.map(({concept: near, how}) => (
                    <li key={near.id}>
                      <TopicSign concept={near} view={view} library={library} />
                      <WhyLabel view={view}>{NEARBY[how](concept)}</WhyLabel>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        ) : (
          <>
            {ownShown.length > 0 && (
              <>
                <h2 id="articles-title">Articles about {concept.label}</h2>
                <ArticleList items={ownShown} view={view} />
              </>
            )}
            {beneathShown.length > 0 && (
              <>
                <h2 id={ownShown.length > 0 ? undefined : 'articles-title'}>
                  Articles about its narrower topics
                </h2>
                <ArticleList items={beneathShown} view={view} />
              </>
            )}
            {shown.length < total && (
              <p className="show-all">
                <Link href={`${viewHref(path, view, {all: 'on'})}#articles`}>
                  Show all {total} articles
                </Link>
              </p>
            )}
          </>
        )}
      </section>
      <BehindThePage
        view={view}
        tree={branches(library.vocabulary, [concept])}
        data={data}
        about={[concept]}
      />
    </Frame>
  )
}
