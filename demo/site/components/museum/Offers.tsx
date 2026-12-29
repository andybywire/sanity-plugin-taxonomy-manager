import Link from 'next/link'

import type {MuseumOffers} from '../../lib/museum-find.ts'
import type {Museum} from '../../lib/museum.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {count} from '../../lib/words-for.ts'
import {exhibitionPath, PLAN_PATH, placePath, roomPath, workPath} from './links.ts'

/** How many works by title to list before asking. */
const FEW = 8

/** #### Offers: what a typed word finds, and why, where a name doesn't say. */
export function Offers({
  offers: {themes, places, exhibitions, works},
  museum: {within},
  typed,
  all,
  view,
}: {
  offers: MuseumOffers
  museum: Pick<Museum, 'within'>
  typed: string
  /** Every work, and not only the first few. */
  all: boolean
  view: View
}) {
  const total = themes.length + places.length + exhibitions.length + works.length
  const listed = all ? works : works.slice(0, FEW)
  return (
    <section className="offers" aria-label={`Found for “${typed}”`} role="status">
      {total === 0 && (
        <p>
          Nothing here is called “{typed}.” Try something a work might show, where it’s from, or its
          title. Who made it isn’t in these records.
        </p>
      )}
      {themes.length + places.length + exhibitions.length > 0 && (
        <ul className="offers-rooms">
          {themes.map(({theme, why}) => {
            const held = within(theme).length
            return (
              <li key={theme.id}>
                <Link className="offer" href={viewHref(roomPath(theme), view)}>
                  {theme.label} <small>{held === 0 ? 'closed' : count(held, 'work')}</small>
                </Link>
                {why && <p>{why}</p>}
              </li>
            )
          })}
          {places.map(({place, works: from, why}) => (
            <li key={place}>
              <Link className="offer" href={viewHref(placePath(place), view)}>
                From {place} <small>{count(from.length, 'work')}</small>
              </Link>
              {why && <p>{why}</p>}
            </li>
          ))}
          {exhibitions.map((exhibition) => (
            <li key={exhibition.id}>
              <Link className="offer" href={viewHref(exhibitionPath(exhibition), view)}>
                {exhibition.title} <small>exhibition</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {listed.length > 0 && (
        <ul className="offers-works">
          {listed.map((work) => (
            <li key={work.id}>
              <Link href={viewHref(workPath(work), view)} prefetch={false}>
                {work.title}
              </Link>{' '}
              <small>{[work.place, work.record.date].filter(Boolean).join(', ')}</small>
            </li>
          ))}
          {listed.length < works.length && (
            <li>
              <Link href={viewHref(PLAN_PATH, view, {find: typed, all: 'on'})} scroll={false}>
                <strong>All {works.length} works with it in their titles</strong>
              </Link>
            </li>
          )}
        </ul>
      )}
    </section>
  )
}
