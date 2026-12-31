import Link from 'next/link'

import {settings} from '../../app/travel-data.ts'
import type {View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import type {Choices, Option} from '../../lib/year.ts'
import {yearHref, type Open} from './links.ts'

/**
 * #### Choose
 * One question and its answers, each with how many guides it would leave. One that would leave
 * none can't be chosen. On a phone the question is a link that shows them.
 */
export function Choose({
  way,
  options,
  choices,
  open,
  view,
}: {
  way: Open
  options: readonly Option<Concept>[]
  choices: Choices
  open: Open | undefined
  view: View
}) {
  const isOpen = open === way
  const {[way]: current, ...others} = choices
  const {ask} = settings.ways[way]
  return (
    <section className={isOpen ? 'choose is-open' : 'choose'} aria-labelledby={`ask-${way}`}>
      <h2 id={`ask-${way}`}>
        <span className="on-wide">{ask}</span>
        <Link
          className="on-phone"
          href={yearHref(choices, view, {open: isOpen ? undefined : way})}
          aria-expanded={isOpen}
          scroll={false}
        >
          <span>
            {ask} {current && <strong>{current.label}</strong>}
          </span>
        </Link>
      </h2>
      <ul>
        {options.map(({value, count, isChosen}) => (
          <li key={value.id}>
            {count > 0 || isChosen ? (
              <Link
                href={yearHref(isChosen ? others : {...others, [way]: value}, view)}
                aria-current={isChosen ? 'true' : undefined}
                scroll={false}
              >
                {value.label} <small>{count}</small>
              </Link>
            ) : (
              <span className="is-none">
                {value.label} <small>{count}</small>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
