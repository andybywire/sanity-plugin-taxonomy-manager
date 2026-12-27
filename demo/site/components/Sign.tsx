import Link from 'next/link'

import {count} from '../lib/words-for.ts'
import type {Library} from '../lib/library.ts'
import {viewHref, type View} from '../lib/view.ts'
import type {Concept} from '../lib/vocabulary.ts'
import {topicPath} from '../settings.ts'
import {Arrow} from './Arrow.tsx'

/** #### Topic Sign: a topic as a way to go, up to a broader one or on to another. */
export function TopicSign({
  concept,
  view,
  library,
  to = 'on',
  look = 'outlined',
}: {
  concept: Concept
  view: View
  /** Given when the sign says how many articles there are. */
  library?: Library
  to?: 'up' | 'on'
  look?: 'outlined' | 'filled' | 'plain'
}) {
  const articles = library?.within(concept).length
  return (
    <Link className={`topic-sign is-${look}`} href={viewHref(topicPath(concept.slug), view)}>
      {to === 'up' && <Arrow to="up" />}
      <span className="topic-sign-name">{concept.label}</span>
      {articles !== undefined && (
        <span className="topic-sign-count">
          {articles === 0 ? 'No articles' : count(articles, 'article')}
        </span>
      )}
      {to === 'on' && <Arrow to="on" />}
    </Link>
  )
}
