import type {Metadata} from 'next'

import {STORIES_PATH} from '../../components/travel/links.ts'
import {Behind, Page} from '../../components/travel/Page.tsx'
import {StoryRows} from '../../components/travel/Stories.tsx'
import {storiesJsonLd} from '../../lib/travel-jsonld.ts'
import {allTags} from '../../lib/travel.ts'
import {readView, type SearchParams} from '../../lib/view.ts'
import {listed} from '../../lib/words-for.ts'
import {getTravel} from '../travel-data.ts'

export const metadata: Metadata = {title: 'Stories'}

export default async function StoriesPage({searchParams}: {searchParams: Promise<SearchParams>}) {
  const view = readView(await searchParams)
  const travel = await getTravel(view)
  const data = storiesJsonLd(travel.stories)
  return (
    <Page view={view} here={{path: STORIES_PATH}} data={data}>
      <header className="title">
        <h1>Stories</h1>
        <p className="lead">First-person, and all invented. The newest is first.</p>
      </header>
      <section className="stories" aria-label="Stories">
        <StoryRows
          stories={travel.stories}
          view={view}
          heading="h2"
          why={(story) => {
            const tags = allTags(story).map(({label}) => label)
            return tags.length > 0 ? `Tagged ${listed(tags)}` : 'Nothing tagged'
          }}
        />
      </section>
      <Behind view={view} travel={travel} terms={[]} data={data} />
    </Page>
  )
}
