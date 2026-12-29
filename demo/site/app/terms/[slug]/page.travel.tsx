import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'

import {termPath} from '../../../components/travel/links.ts'
import {Behind, Page, taggedBy} from '../../../components/travel/Page.tsx'
import {StoryRows} from '../../../components/travel/Stories.tsx'
import {Months, YearRows} from '../../../components/travel/Year.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {editAttribute} from '../../../lib/edit.ts'
import {termJsonLd} from '../../../lib/travel-jsonld.ts'
import {taggedWith} from '../../../lib/travel.ts'
import {PLAIN_VIEW, readView, viewHref, type SearchParams} from '../../../lib/view.ts'
import {count, listed} from '../../../lib/words-for.ts'
import {monthOptions} from '../../../lib/year.ts'
import {getEditing, getTravel, settings} from '../../travel-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const concept = (await getTravel(PLAIN_VIEW)).concept(await slugIn(params))
  return {title: concept?.label ?? 'No page here', description: concept?.definition}
}

export default async function TermPage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const travel = await getTravel(view)
  const concept = travel.concept(await slugIn(params))
  if (!concept) notFound()

  const way = travel.wayOf(concept)
  const guides = taggedWith(travel.guides, concept)
  const stories = taggedWith(travel.stories, concept)
  const data = termJsonLd(concept, travel, guides, stories)
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, concept.id, 'skosConcept')

  return (
    <Page view={view} here={{path: termPath(concept)}} data={data}>
      <header className="title is-term">
        <p className="title-kind">{settings.ways[way].says}</p>
        <h1 data-sanity={edit('prefLabel')}>{concept.label}</h1>
        <div>
          <p className="lead" data-sanity={edit('definition')}>
            {concept.definition}
          </p>
          {concept.altLabels.length > 0 && (
            <p data-sanity={edit('altLabel')}>Also called {listed(concept.altLabels)}</p>
          )}
          {concept.related.length > 0 && (
            <p data-sanity={edit('related')}>
              Related:{' '}
              {concept.related.map((other, at) => (
                <span key={other.id}>
                  {at > 0 && ', '}
                  <Link href={viewHref(termPath(other), view)}>{other.label}</Link>
                </span>
              ))}
            </p>
          )}
          <WhyLabel view={view}>
            The vocabulary’s own words, from {travel.vocabularies[way].scheme.title}
          </WhyLabel>
        </div>
      </header>

      {guides.length > 0 ? (
        <div className="year">
          <Months
            options={monthOptions(travel, {[way]: concept})}
            choices={{[way]: concept}}
            view={view}
          >
            {count(guides.length, 'guide')}
          </Months>
          <YearRows
            guides={guides}
            view={view}
            name={`Guides tagged ${concept.label}, by when each season starts`}
            why={() => taggedBy([concept], view)}
          />
        </div>
      ) : (
        <p className="nothing">No guide is tagged with it.</p>
      )}
      {stories.length > 0 && (
        <section className="stories" aria-labelledby="stories">
          <h2 id="stories">{stories.length === 1 ? 'A story' : `${stories.length} stories`}</h2>
          <StoryRows stories={stories} view={view} why={() => taggedBy([concept], view)} />
        </section>
      )}
      <Behind view={view} travel={travel} terms={[concept]} data={data} />
    </Page>
  )
}
