import Link from 'next/link'

import type {Exhibition, Work} from '../../lib/museum.ts'
import {shapeOf} from '../../lib/size.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {exhibitionPath} from './links.ts'
import {Picture} from './Picture.tsx'

const DAY = new Intl.DateTimeFormat('en-US', {dateStyle: 'long', timeZone: 'UTC'})
const DAY_ALONE = new Intl.DateTimeFormat('en-US', {month: 'long', day: 'numeric', timeZone: 'UTC'})

/** "July 18 to November 29, 2026". */
export function dates({opensOn, closesOn}: Pick<Exhibition, 'opensOn' | 'closesOn'>): string {
  if (!opensOn) return ''
  const [from, to] = [new Date(opensOn), closesOn ? new Date(closesOn) : undefined]
  if (!to) return `From ${DAY.format(from)}`
  const isOneYear = from.getUTCFullYear() === to.getUTCFullYear()
  return `${(isOneYear ? DAY_ALONE : DAY).format(from)} to ${DAY.format(to)}`
}

/** How tall a picture is here, in CSS pixels. */
const TALL = 130

/** #### Exhibition Row: one exhibition, with a few of its works. */
export function ExhibitionRow({
  exhibition,
  view,
  without = [],
}: {
  exhibition: Exhibition
  view: View
  /** Works that the page has already. */
  without?: readonly Work[]
}) {
  const {title, description, works} = exhibition
  const seen = works
    .filter((work) => work.picture && shapeOf(work) < 3 && !without.includes(work))
    .slice(0, 5)
  return (
    <li className="exhibition-row">
      <h3>
        <Link href={viewHref(exhibitionPath(exhibition), view)}>{title}</Link>
      </h3>
      <p className="dates">{dates(exhibition)}</p>
      <p>{description}</p>
      <div className="strip" aria-hidden="true">
        {seen.map((work) => {
          const wide = TALL * shapeOf(work)
          return (
            <span key={work.id} className="frame" style={{width: `${wide}px`, height: `${TALL}px`}}>
              <Picture picture={work.picture!} drawn={{phone: wide, wide}} cropped />
            </span>
          )
        })}
      </div>
    </li>
  )
}
