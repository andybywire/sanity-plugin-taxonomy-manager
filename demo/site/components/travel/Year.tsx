import Link from 'next/link'
import type {ReactNode} from 'react'

import {MONTHS, strips, type Month, type Strip} from '../../lib/season.ts'
import type {Guide} from '../../lib/travel.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {count} from '../../lib/words-for.ts'
import type {Choices, Option} from '../../lib/year.ts'
import {WhyLabel} from '../Why.tsx'
import {guidePath, yearHref} from './links.ts'
import {Ahead, NoPicture, Picture, type Size} from './Picture.tsx'

/** #### Months: the year across the top, which stays in view. Each month is a choice. */
export function Months({
  options,
  choices,
  view,
  children,
}: {
  options: readonly Option<Month>[]
  choices: Choices
  view: View
  /** What's asked, or said, beside them. */
  children: ReactNode
}) {
  return (
    <nav className="months" aria-labelledby="when">
      <h2 id="when">{children}</h2>
      <ul>
        {options.map(({value, count: left, isChosen}) => {
          const {when, ...others} = choices
          const name = (
            <>
              <span aria-hidden="true">{MONTHS[value].slice(0, 3)}</span>
              <span className="unseen">{MONTHS[value]}, </span>
              <small>
                {left}
                <span className="unseen"> {left === 1 ? 'guide' : 'guides'}</span>
              </small>
            </>
          )
          return (
            <li key={value}>
              {left > 0 || isChosen ? (
                <Link
                  href={yearHref(isChosen ? others : {...others, when: value}, view)}
                  aria-current={isChosen ? 'true' : undefined}
                  scroll={false}
                >
                  {name}
                </Link>
              ) : (
                <span className="is-none">{name}</span>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/**
 * How wide a strip is, on a screen that draws them. One month's is taller than its picture is at
 * that width, so nothing is fetched smaller than the first number.
 */
const stripSize = ({from, to}: Strip): Size => {
  const months = to - from + 1
  return {
    sizes: `max(180px, ${Math.ceil(months * 6.7)}vw)`,
    range: [180, Math.max(400, months * 230)],
  }
}
/** How wide a phone shows the picture beside a name, and above one once something is chosen. */
const photoSize = (isWide: boolean): Size =>
  isWide ? {sizes: '100vw', range: [400, 1300]} : {sizes: '180px', range: [180, 600]}

/** Its season as strips of its photograph, or as outlines. Only drawing: the words are beside it. */
const Strips = ({guide, outline = false}: {guide: Guide; outline?: boolean}) => (
  <span className="strips" aria-hidden="true">
    {strips(guide.season).map((strip) => (
      <span
        key={strip.from}
        className={strip.runs ? `strip runs-${strip.runs}` : 'strip'}
        style={{gridColumn: `${strip.from + 1} / ${strip.to + 2}`}}
      >
        {!outline &&
          (guide.photo ? (
            <Picture photo={guide.photo} size={stripSize(strip)} drawing />
          ) : (
            <NoPicture guide={guide} line />
          ))}
      </span>
    ))}
  </span>
)

/** The same on a phone, which has no room for pictures there: a letter for each month. */
const Letters = ({guide: {season}}: {guide: Guide}) => (
  <span className="letters" aria-hidden="true">
    {MONTHS.map((name, month) => (
      <span key={name} className={season.months.includes(month) ? 'is-in' : undefined}>
        {name[0]}
      </span>
    ))}
  </span>
)

/** Where a label goes to be under the first strip it explains, or to end with it late in the year. */
const underStrips = ({season}: Guide) => {
  const [first] = strips(season)
  if (!first) return undefined
  return first.from < 7
    ? {gridColumn: `${first.from + 1} / -1`}
    : {gridColumn: `1 / ${first.to + 2}`, justifySelf: 'end'}
}

/**
 * #### Year Rows
 * A row for each guide, with its name, where it is, and its season drawn across the months. **A
 * table to a screen reader:** the roles are written out because the styles would lose them.
 */
export function YearRows({
  guides,
  view,
  name,
  outline = false,
  isWide = false,
  ahead,
  why,
}: {
  guides: readonly Guide[]
  view: View
  /** What the table holds, for a screen reader. */
  name: string
  /** For guides that don't fit: they stay, but only as outlines. */
  outline?: boolean
  /** Whether a phone gives each photograph the width of the screen. */
  isWide?: boolean
  /** How many rows' photographs to ask for first, on a wide screen and on a phone. */
  ahead?: {wide: number; phone: number}
  why?: (guide: Guide) => string
}) {
  const first = (count = 0) =>
    guides.slice(0, count).flatMap(({photo, season}) => (photo ? [{photo, season}] : []))
  return (
    <>
      {first(ahead?.wide).flatMap(({photo, season}) =>
        strips(season).map((strip) => (
          <Ahead
            key={photo.url + strip.from}
            photo={photo}
            size={stripSize(strip)}
            media="(width >= 700px)"
          />
        )),
      )}
      {first(ahead?.phone).map(({photo}) => (
        <Ahead key={photo.url} photo={photo} size={photoSize(isWide)} media="(width < 700px)" />
      ))}
      <table role="table" className={outline ? 'rows is-outline' : 'rows'} aria-label={name}>
        <thead role="rowgroup" className="unseen">
          <tr role="row">
            <th role="columnheader">Guide</th>
            <th role="columnheader">Country</th>
            <th role="columnheader">Best season</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {guides.map((guide) => (
            <tr role="row" className="row" key={guide.id}>
              <th role="rowheader" scope="row">
                <Link href={viewHref(guidePath(guide), view)}>{guide.title}</Link>
              </th>
              <td role="cell" className="row-where">
                {guide.country}
              </td>
              <td role="cell" className="row-season">
                <span className={guide.season.months.length > 0 ? 'unseen' : 'row-unread'}>
                  {guide.season.text || 'No season given'}
                </span>
                <Strips guide={guide} outline={outline} />
                <Letters guide={guide} />
                {why && view.why && (
                  <div className="row-why">
                    <div style={underStrips(guide)}>
                      <WhyLabel view={view}>{why(guide)}</WhyLabel>
                    </div>
                  </div>
                )}
              </td>
              {!outline && (
                <td role="presentation" className="row-photo" aria-hidden="true">
                  {guide.photo ? (
                    <Picture photo={guide.photo} size={photoSize(isWide)} drawing />
                  ) : (
                    <NoPicture guide={guide} />
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

/**
 * #### Squares
 * One guide's year, as twelve squares with its months filled. Each leads to what else is in
 * season then.
 */
export const Squares = ({
  guide: {season},
  options,
  view,
}: {
  guide: Guide
  options: readonly Option<Month>[]
  view: View
}) => (
  <ul className="squares">
    {options.map(({value, count: left}) => {
      const isIn = season.months.includes(value)
      return (
        <li key={value} className={isIn ? 'is-in' : undefined}>
          <Link href={yearHref({when: value}, view)}>
            <span aria-hidden="true">{MONTHS[value].slice(0, 3)}</span>
            <span className="unseen">
              {MONTHS[value]}
              {isIn ? ', in season' : ''}. See {count(left, 'guide')} for {MONTHS[value]}
            </span>
          </Link>
        </li>
      )
    })}
  </ul>
)
