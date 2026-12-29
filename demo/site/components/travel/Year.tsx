import Link from 'next/link'
import type {ReactNode} from 'react'

import {MONTHS, strips, type Month} from '../../lib/season.ts'
import type {Guide} from '../../lib/travel.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {count} from '../../lib/words-for.ts'
import type {Choices, Option} from '../../lib/year.ts'
import {WhyLabel} from '../Why.tsx'
import {guidePath, yearHref} from './links.ts'
import {Picture} from './Picture.tsx'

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

/** Its season as strips of its photograph, or as outlines. Only drawing: the words are beside it. */
const Strips = ({guide, outline = false}: {guide: Guide; outline?: boolean}) => (
  <span className="strips" aria-hidden="true">
    {strips(guide.season).map(({from, to, runs}) => (
      <span
        key={from}
        className={runs ? `strip runs-${runs}` : 'strip'}
        style={{gridColumn: `${from + 1} / ${to + 2}`}}
      >
        {!outline && guide.photo && <Picture photo={guide.photo} width={960} drawing />}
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
  why,
}: {
  guides: readonly Guide[]
  view: View
  /** What the table holds, for a screen reader. */
  name: string
  /** For guides that don't fit: they stay, but only as outlines. */
  outline?: boolean
  why?: (guide: Guide) => string
}) {
  return (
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
            {!outline && guide.photo && (
              <td role="presentation" className="row-photo" aria-hidden="true">
                <Picture photo={guide.photo} width={500} drawing />
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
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
