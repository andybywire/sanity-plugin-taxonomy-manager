import Link from 'next/link'
import type {CSSProperties, ReactNode} from 'react'

import {lineOf, type Work} from '../../lib/museum.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {WhyLabel} from '../Why.tsx'
import {workPath} from './links.ts'
import {Large} from './Picture.tsx'

/**
 * #### Opening
 * A page's first screen: one of its works, large, beside its name and what it says of itself. The
 * picture is as wide as its own shape asks, so that as little as possible of it is cut off.
 */
export function Opening({
  work,
  view,
  why,
  children,
}: {
  /** With none, the words have the whole width. */
  work: Work | undefined
  view: View
  /** Why this one, of all of them. */
  why: string
  children: ReactNode
}) {
  const picture = work?.picture
  const shape = picture ? Math.round((picture.width / picture.height) * 100) / 100 : 0
  return (
    <div
      className={`opening${picture ? '' : ' has-none'}`}
      style={{'--shape': shape} as CSSProperties}
    >
      <div className="opening-says">{children}</div>
      {picture && (
        <figure className="opening-picture">
          <Large
            picture={picture}
            sizes={`(width < 900px) max(100vw, ${Math.round(shape * 52)}svh), max(62vw, ${Math.round(shape * 80)}svh)`}
          />
          <figcaption>
            <Link href={viewHref(workPath(work), view)}>
              <strong>{work.title}</strong>
            </Link>
            {lineOf(work).map((line) => (
              <span key={line}>{line}</span>
            ))}
            <WhyLabel view={view}>{why}</WhyLabel>
          </figcaption>
        </figure>
      )}
    </div>
  )
}
