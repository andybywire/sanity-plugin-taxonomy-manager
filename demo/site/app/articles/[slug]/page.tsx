import {PortableText, type PortableTextBlock} from '@portabletext/react'
import type {Metadata} from 'next'
import {notFound} from 'next/navigation'

import {ArticleList} from '../../../components/ArticleList.tsx'
import {Frame} from '../../../components/Frame.tsx'
import {Judging} from '../../../components/Judging.tsx'
import {TopicSign} from '../../../components/Sign.tsx'
import {BehindThePage, JsonLdScript, WhyLabel} from '../../../components/Why.tsx'
import {branches} from '../../../lib/branch.ts'
import {editAttribute} from '../../../lib/edit.ts'
import {articleJsonLd} from '../../../lib/jsonld.ts'
import {compareTags} from '../../../lib/library.ts'
import {LINK_KINDS, relatedArticles, relatedReason, type LinkKind} from '../../../lib/related.ts'
import {PLAIN_VIEW, readView, type SearchParams} from '../../../lib/view.ts'
import {count, listed} from '../../../lib/words-for.ts'
import {articlePath} from '../../../settings.ts'
import {getBody, getBothLibraries, getEditing, getLibrary, settings} from '../../data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {slug} = await params
  const article = (await getLibrary(PLAIN_VIEW)).bySlug.get(decodeURIComponent(slug))
  return {title: article?.title ?? 'No page here', description: article?.description}
}

const LINKS: Record<LinkKind, string> = {
  shared: 'a shared topic, the strongest link',
  broader: 'a topic and its broader one',
  siblings: 'two topics under the same broader one',
  related: 'two topics marked as related',
}

export default async function ArticlePage({params, searchParams}: Props) {
  const slug = decodeURIComponent((await params).slug)
  const view = readView(await searchParams)
  const library = await getLibrary(view)
  const article = library.bySlug.get(slug)
  if (!article) notFound()

  const body = await getBody(slug)
  const related = relatedArticles(library, article)
  const path = articlePath(slug)
  const data = articleJsonLd(article, library, path)
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, article.id, settings.article.type)
  const whose = view.tags === 'autotag' ? 'given by AutoTag' : 'reviewed'
  const both = view.judge ? await getBothLibraries() : undefined
  const comparison =
    both &&
    compareTags(
      both.reviewed.bySlug.get(slug)?.topics ?? [],
      both.autotag.bySlug.get(slug)?.topics ?? [],
    )

  return (
    <Frame view={view} here={{path}}>
      <JsonLdScript data={data} />
      <article className="article">
        <header>
          {article.topics.length > 0 && (
            <nav
              className="article-topics"
              aria-label="Topics"
              data-sanity={edit(settings.article.tags)}
            >
              <ul>
                {article.topics.map((topic) => (
                  <li key={topic.id}>
                    <TopicSign
                      concept={topic}
                      view={view}
                      to={topic === article.primary ? 'up' : 'on'}
                      look={topic === article.primary ? 'filled' : 'outlined'}
                    />
                    <WhyLabel view={view}>
                      {topic === article.primary ? `Primary topic, ${whose}` : `Topic, ${whose}`}
                    </WhyLabel>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {article.topics.length === 0 && (
            <WhyLabel view={view}>
              {view.tags === 'autotag'
                ? 'AutoTag gave this article no topics'
                : 'This article has no topics, so nothing links to it from one'}
            </WhyLabel>
          )}
          <h1 data-sanity={edit('title')}>{article.title}</h1>
          <p className="lead" data-sanity={edit('shortDescription')}>
            {article.description}
          </p>
          {article.audience.length > 0 && (
            <p className="audience">For {listed(article.audience).toLowerCase()}</p>
          )}
        </header>
        {comparison && <Judging {...comparison} view={view} />}
        <div className="article-body" data-sanity={edit('body')}>
          <PortableText value={(body ?? []) as PortableTextBlock[]} />
        </div>
        {article.sources.length > 0 && (
          <section className="sources" aria-labelledby="sources">
            <h2 id="sources">Sources</h2>
            <ul>
              {article.sources.map(({title, url}) => (
                <li key={url}>
                  <a href={url} rel="noreferrer">
                    {title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
      {related.length > 0 && (
        <section className="block" aria-labelledby="related">
          <h2 id="related">Related articles</h2>
          <ArticleList
            view={view}
            items={related.map(({article: other, link}) => ({
              article: other,
              reason: relatedReason(link),
              why: `Linked by ${LINKS[link.kind]}. ${count(library.within(link.through).length, 'article')} under ${link.through.label}`,
            }))}
          />
        </section>
      )}
      {related.length === 0 && view.why && (
        <section className="block">
          <h2>No related articles</h2>
          <WhyLabel view={view}>
            None of the {LINK_KINDS.length} kinds of link joins this article’s topics to another’s
          </WhyLabel>
        </section>
      )}
      <BehindThePage
        view={view}
        treeTitle="Where its topics sit in the vocabulary"
        tree={branches(library.vocabulary, article.topics, {beneath: false})}
        data={data}
        about={article.topics}
      />
    </Frame>
  )
}
