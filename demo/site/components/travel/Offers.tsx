import Link from 'next/link'

import type {Offers as Found} from '../../lib/travel-find.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {count} from '../../lib/words-for.ts'
import {chosen, type Choices} from '../../lib/year.ts'
import {guidePath, yearHref} from './links.ts'

/** #### Offers: what a typed word finds, and why, where a name doesn't say. */
export function Offers({
  offers: {choices: found, guides},
  typed,
  choices,
  view,
}: {
  offers: Found
  typed: string
  choices: Choices
  view: View
}) {
  const hasOthers = chosen(choices).length > 0
  return (
    <section className="offers" aria-label={`Found for “${typed}”`} role="status">
      {found.length + guides.length === 0 && (
        <p>Nothing here is called “{typed}.” Try a country, a month, or something you’d go for.</p>
      )}
      <ul>
        {found.map((one) => (
          <li key={`${one.asked}-${one.name}`}>
            {one.count > 0 ? (
              <Link
                className="offer"
                href={yearHref({...choices, ...one.choices}, view, {said: typed})}
                scroll={false}
              >
                {one.name} <small>{count(one.count, 'guide')}</small>
              </Link>
            ) : one.alone > 0 ? (
              <Link
                className="offer"
                href={yearHref(one.choices, view, {said: typed})}
                scroll={false}
              >
                {one.name} <small>{count(one.alone, 'guide')}</small>
              </Link>
            ) : (
              <span className="offer is-none">
                {one.name} <small>no guides</small>
              </span>
            )}
            {one.why && <p>{one.why}</p>}
            {hasOthers && one.count === 0 && one.alone > 0 && (
              <p>It doesn’t fit with what you’ve chosen, so choosing it clears that.</p>
            )}
          </li>
        ))}
        {guides.map(({guide, why}) => (
          <li key={guide.id}>
            <Link className="offer is-guide" href={viewHref(guidePath(guide), view)}>
              {guide.title}
            </Link>
            {why && <p>{why}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
