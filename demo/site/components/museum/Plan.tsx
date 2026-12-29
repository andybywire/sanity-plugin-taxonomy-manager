import Link from 'next/link'
import {ViewTransition, type CSSProperties} from 'react'

import {PLAN_WIDTHS, SHAPES, type Plan as Drawing, type Width} from '../../lib/building.ts'
import type {Box, DrawnRoom, PlanRoom} from '../../lib/plan.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {PLAN_PATH, roomPath} from './links.ts'

const round = (n: number) => Math.round(n * 10) / 10
/** Each width's numbers are properties of their own, and the styles choose between them. */
const LETTER: Readonly<Record<Width, string>> = {phone: 'p', small: 's', middle: 'm', wide: 'w'}

/**
 * #### Plan
 * The vocabulary as a building, and as a nested list, which is what a screen reader is told. Each
 * name is a link into its room. It's drawn in the browser's own units, so nothing here is measured
 * on the page: the server has already made every room to fit its name.
 *
 * @param lit - the rooms a typed word has found
 */
export function Plan({
  plan: {wings, buildings, themeOf},
  view,
  lit = [],
}: {
  plan: Drawing
  view: View
  lit?: readonly Concept[]
}) {
  const drawn = Object.fromEntries(
    PLAN_WIDTHS.map((width) => [
      width,
      new Map(buildings[width].rooms.map((room) => [room.id, room])),
    ]),
  ) as Record<Width, Map<string, DrawnRoom>>
  const styleOf = (id: string) =>
    Object.fromEntries(
      PLAN_WIDTHS.flatMap((width) => {
        const {x, y, w, h, size} = drawn[width].get(id)!
        const letter = LETTER[width]
        return Object.entries({x, y, w, h, f: size}).map(([name, value]) => [
          `--${letter}${name}`,
          round(value),
        ])
      }),
    ) as CSSProperties

  // A theme with two broader ones has a room in each, and only one of them can move.
  const moved = new Set<Concept>()
  const roomsOf = (rooms: readonly PlanRoom[], level: number) => (
    <ul>
      {rooms.map(({id, name, count, note, rooms: inside}) => {
        const theme = themeOf.get(id)!
        const isFirst = !moved.has(theme)
        moved.add(theme)
        const box = (
          <Link
            href={viewHref(roomPath(theme), view)}
            className={`box${count === 0 ? ' is-closed' : ''}${lit.includes(theme) ? ' is-lit' : ''}`}
            style={styleOf(id)}
          >
            <span className="name">{name}</span>{' '}
            <small>
              {count}
              <span className="unseen">
                {count === 1 ? ' work' : ' works'}
                {count === 0 && ', closed'}
              </span>
              {note && (
                <>
                  {' '}
                  <span className="box-note">{note}</span>
                </>
              )}
            </small>
          </Link>
        )
        return (
          <li key={id} className={`level-${level}`}>
            {isFirst ? (
              <ViewTransition
                name={`room-${theme.slug}`}
                share="walk"
                update="rebuild"
                default="none"
              >
                {box}
              </ViewTransition>
            ) : (
              box
            )}
            {inside.length > 0 && roomsOf(inside, level + 1)}
          </li>
        )
      })}
    </ul>
  )
  return (
    <nav
      className="building"
      aria-label="Plan of the museum"
      style={
        Object.fromEntries(
          PLAN_WIDTHS.map((width) => [`--${LETTER[width]}t`, round(buildings[width].height)]),
        ) as CSSProperties
      }
    >
      <div className="floor">
        {roomsOf(wings, 0)}
        {PLAN_WIDTHS.map((width) => (
          <svg
            key={width}
            className={`doors is-${width}`}
            viewBox={`0 0 ${SHAPES[width].width} ${round(buildings[width].height)}`}
            aria-hidden="true"
          >
            <path d={buildings[width].doors.map(rect).join('')} />
          </svg>
        ))}
      </div>
    </nav>
  )
}

/** A little over the wall on each side, or a hairline of it would show. */
const rect = ({x, y, w, h}: Box) => {
  const [dx, dy] = w < h ? [0.8, 0] : [0, 0.8]
  return `M${round(x - dx)} ${round(y - dy)}h${round(w + 2 * dx)}v${round(h + 2 * dy)}h${round(-w - 2 * dx)}z`
}

/** #### Floor Plan: the building alone, drawn small, with some of its rooms marked. */
export function FloorPlan({
  plan: {buildings, themeOf},
  here = [],
}: {
  plan: Drawing
  here?: readonly Concept[]
}) {
  const {width, height, rooms, wings, doors} = buildings.wide
  const isHere = ({id}: {id: string}) => {
    const theme = themeOf.get(id)
    return theme !== undefined && here.includes(theme)
  }
  const marked = [
    ...wings.filter(isHere),
    ...rooms.filter((room) => room.level > 0 && isHere(room)),
  ]
  const path = (boxes: readonly Box[]) =>
    boxes
      .map(({x, y, w, h}) => `M${round(x)} ${round(y)}h${round(w)}v${round(h)}h${round(-w)}z`)
      .join('')
  return (
    <svg
      className="floor-plan"
      viewBox={`-6 -6 ${width + 12} ${round(height) + 12}`}
      aria-hidden="true"
    >
      <path className="walls" d={`M-6 -6h${width + 12}v${round(height) + 12}h${-width - 12}z`} />
      <path className="floors" d={path(rooms) + doors.map(rect).join('')} />
      <path className="here" d={path(marked)} />
    </svg>
  )
}

/** #### Small Plan: where a room is in the building, and the way to it. */
export const SmallPlan = ({
  plan,
  view,
  here,
}: {
  plan: Drawing
  view: View
  here: readonly Concept[]
}) => (
  <Link className="small-plan" href={viewHref(PLAN_PATH, view)}>
    <FloorPlan plan={plan} here={here} />
    <span>Floor plan</span>
  </Link>
)
