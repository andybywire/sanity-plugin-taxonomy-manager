import Link from 'next/link'

import type {Museum} from '../../lib/museum.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {WhyLabel} from '../Why.tsx'
import {roomPath} from './links.ts'

/**
 * #### Doors
 * A wall with a way through to each of some other rooms, as the plan draws them: a gap for a room
 * with works in it, and solid wall for one that's closed.
 */
export function Doors({
  themes,
  museum: {within},
  view,
  name,
  arrow,
  why,
  edit,
}: {
  themes: readonly Concept[]
  museum: Pick<Museum, 'within'>
  view: View
  /** What these rooms are to this one. */
  name: string
  /** For the way back up. */
  arrow?: string
  why: string
  edit?: string
}) {
  if (themes.length === 0) return null
  return (
    <nav className="doors-wall" aria-label={name} data-sanity={edit}>
      <span className="doors-name" aria-hidden="true">
        {name}
      </span>
      <ul>
        {themes.map((theme) => {
          const works = within(theme).length
          return (
            <li key={theme.id} className={works === 0 ? 'is-closed' : undefined}>
              <Link href={viewHref(roomPath(theme), view)}>
                {arrow && <span aria-hidden="true">{arrow} </span>}
                {theme.label} <small>{works === 0 ? 'closed' : works}</small>
              </Link>
            </li>
          )
        })}
      </ul>
      <WhyLabel view={view}>{why}</WhyLabel>
    </nav>
  )
}
