import {PortableText, type PortableTextBlock} from '@portabletext/react'
import type {Metadata} from 'next'
import {notFound} from 'next/navigation'

import {storyPath} from '../../../components/travel/links.ts'
import {Behind, Page} from '../../../components/travel/Page.tsx'
import {day} from '../../../components/travel/Stories.tsx'
import {Judging, Tags} from '../../../components/travel/Tags.tsx'
import {YearRows} from '../../../components/travel/Year.tsx'
import {editAttribute} from '../../../lib/edit.ts'
import {storyJsonLd} from '../../../lib/travel-jsonld.ts'
import {allTags, compareTravelTags} from '../../../lib/travel.ts'
import {PLAIN_VIEW, readView, type SearchParams} from '../../../lib/view.ts'
import {getBody, getBothTravels, getEditing, getTravel, settings} from '../../travel-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const story = (await getTravel(PLAIN_VIEW)).story(await slugIn(params))
  return {title: story?.title ?? 'No page here', description: story?.description}
}

export default async function StoryPage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const slug = await slugIn(params)
  const travel = await getTravel(view)
  const story = travel.story(slug)
  if (!story) notFound()

  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, story.id, settings.types.story)
  const data = storyJsonLd(story, travel)
  const body = await getBody('story', slug)
  const both = view.judge ? await getBothTravels() : undefined
  const comparison =
    both && compareTravelTags(both.reviewed.story(slug)!, both.autotag.story(slug)!)

  return (
    <Page view={view} here={{path: storyPath(story)}} data={data}>
      <article className="story">
        <header>
          <h1 data-sanity={edit('title')}>{story.title}</h1>
          <p className="lead" data-sanity={edit('shortDescription')}>
            {story.description}
          </p>
        </header>
        <div className="story-sheet">
          <div className="beside">
            <p className="byline">
              <span data-sanity={edit('author')}>By {story.author}</span>
              <time dateTime={story.publishedOn} data-sanity={edit('publishedOn')}>
                {day(story.publishedOn)}
              </time>
            </p>
            <Tags one={story} view={view} edit={edit} />
          </div>
          <div className="text" data-sanity={edit('body')}>
            <PortableText value={body as PortableTextBlock[]} />
          </div>
        </div>
        {comparison && <Judging comparison={comparison} view={view} />}
      </article>
      {story.guides.length > 0 && (
        <section className="own-year" aria-labelledby="mentions">
          <h2 id="mentions">
            {story.guides.length === 1 ? 'The guide it mentions' : 'The guides it mentions'}
          </h2>
          <YearRows
            guides={story.guides}
            view={view}
            name="Guides this story mentions"
            why={() => 'Linked by hand, in this story'}
          />
        </section>
      )}
      <Behind view={view} travel={travel} terms={allTags(story)} data={data} />
    </Page>
  )
}
