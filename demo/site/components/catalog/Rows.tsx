import Link from 'next/link'
import type {ReactNode} from 'react'

import type {Item} from '../../lib/catalog.ts'
import {itemDetail} from '../../lib/connections.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {itemPath, subjectPath} from './links.ts'

/** #### Row: one ruled part of the catalog, its name in the narrow column. */
export function Row({
  name,
  count,
  note,
  id,
  children,
}: {
  name: ReactNode
  count?: number
  note?: ReactNode
  id: string
  children: ReactNode
}) {
  return (
    <section className="row" aria-labelledby={id}>
      <div className="row-name">
        <h2 id={id}>
          {name}
          {count !== undefined && <span className="row-count"> {count}</span>}
        </h2>
        {note && <div className="row-note">{note}</div>}
      </div>
      <div className="row-body">{children}</div>
    </section>
  )
}

export type Entry = {
  item: Item
  /** Said to everyone. */
  reason?: ReactNode
  /** A black label, with "why" on. */
  why?: ReactNode
}

/** #### Entries: items as a printed catalog lists them: code, name, then what it is. */
export function Entries({
  entries,
  view,
  level = 3,
  short = false,
}: {
  entries: readonly Entry[]
  view: View
  level?: 3 | 4
  /** Leaves out the descriptions. */
  short?: boolean
}) {
  const Title = `h${level}` as const
  return (
    <ul className={short ? 'entries is-short' : 'entries'}>
      {entries.map(({item, reason, why}) => (
        <li key={item.id}>
          <div className="entry-head">
            <Title>
              <Link href={viewHref(itemPath(item), view)}>{item.title}</Link>
            </Title>
            <p className="entry-detail">
              {item.kind === 'person' ? item.facts.role : itemDetail(item)}
              {item.kind === 'person' && <span>{item.facts.department}</span>}
            </p>
          </div>
          <div className="entry-text">
            {reason && <p className="entry-reason">{reason}</p>}
            {!short && item.description && <p>{item.description}</p>}
            {view.why && why && <p className="why-label">{why}</p>}
          </div>
        </li>
      ))}
    </ul>
  )
}

/** #### Subject Link: a subject, always on orange, wherever it is. */
export const SubjectLink = ({
  concept,
  view,
  children,
}: {
  concept: Concept
  view: View
  children?: ReactNode
}) => (
  <Link className="subject-link" href={viewHref(subjectPath(concept), view)}>
    {concept.label}
    {children}
  </Link>
)
