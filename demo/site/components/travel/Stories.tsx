import Link from 'next/link'

import type {Story} from '../../lib/travel.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {WhyLabel} from '../Why.tsx'
import {storyPath} from './links.ts'

/** "February 9, 2026". A date with no time is the same day everywhere. */
export const day = (date: string): string =>
  date
    ? new Intl.DateTimeFormat('en-US', {dateStyle: 'long', timeZone: 'UTC'}).format(new Date(date))
    : ''

/** #### Story Rows: stories in type alone, so none looks like a guide. */
export const StoryRows = ({
  stories,
  view,
  heading: Heading = 'h3',
  why,
}: {
  stories: readonly Story[]
  view: View
  heading?: 'h2' | 'h3'
  why?: (story: Story) => string
}) => (
  <ul className="story-rows">
    {stories.map((story) => (
      <li key={story.id}>
        <Heading>
          <Link href={viewHref(storyPath(story), view)}>{story.title}</Link>
        </Heading>
        <p>{story.description}</p>
        <p className="story-by">
          {story.author}
          <br />
          <time dateTime={story.publishedOn}>{day(story.publishedOn)}</time>
        </p>
        {why && <WhyLabel view={view}>{why(story)}</WhyLabel>}
      </li>
    ))}
  </ul>
)
