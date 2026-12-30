import Link from 'next/link'
import {ViewTransition, type CSSProperties} from 'react'

import {framing, largeUrl, type Great as Framed} from '../../lib/front.ts'
import {lineOf, type Museum, type Work} from '../../lib/museum.ts'
import {shortTitle} from '../../lib/size.ts'
import {wide} from '../../lib/serif.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {WhyLabel} from '../Why.tsx'
import {roomPath, workPath} from './links.ts'
import {pictureUrl} from '../../lib/picture.ts'

const LARGE = [1300, 2000, 2900]
const round = (n: number) => Math.round(n * 10_000) / 10_000

/**
 * #### Great
 * One work that fills the first screen, with its themes as doors, very large, over the lower part
 * of it. It's framed so that what matters is never cut off or covered (`lib/front.ts`).
 */
export function Great({
  great,
  work,
  next,
  museum: {within},
  view,
}: {
  great: Framed
  work: Work
  /** The one after it. */
  next: Work
  museum: Pick<Museum, 'within'>
  view: View
}) {
  const picture = work.picture!
  const {within: part, shape, wide: middle, narrow} = framing(great, picture)
  const large = largeUrl(picture)
  // Its count is part of a door's width.
  const longest = Math.max(...work.themes.map(({label}) => wide(label) + 1.2))
  const drawn = `calc(max(100vw, ${Math.round(shape * 100)}svh) / ${part.width})`
  return (
    <section className={`great is-${great.doors}`} aria-label="A work from the collection">
      <div
        className="great-stage"
        style={
          {
            '--shape': round(shape),
            '--cx': part.x,
            '--cy': part.y,
            '--cw': part.width,
            '--ch': part.height,
            '--fx': round(middle.x),
            '--fy': round(middle.y),
            '--nx': round(narrow.x),
            '--ny': round(narrow.y),
            '--level': `${(great.level ?? 0.32) * 100}cqh`,
            '--doors': work.themes.length,
            '--longest': round(longest),
          } as CSSProperties
        }
      >
        <Link
          className="great-picture"
          href={viewHref(workPath(work), view)}
          tabIndex={-1}
          aria-hidden="true"
          prefetch={false}
        >
          {/* A small copy is there almost at once, and the large one is drawn over it. */}
          <img src={pictureUrl(picture.url, 640)} alt="" fetchPriority="high" />
          <img
            src={pictureUrl(large, 1300)}
            srcSet={LARGE.map((one) => `${pictureUrl(large, one)} ${one}w`).join(', ')}
            sizes={drawn}
            alt=""
            fetchPriority="high"
          />
        </Link>
        <nav className="great-doors" aria-label="Its themes">
          {work.themes.map((theme) => (
            <ViewTransition key={theme.id} name={`room-${theme.slug}`} share="walk" default="none">
              <Link href={viewHref(roomPath(theme), view)}>
                {theme.label} <small>{within(theme).length} works</small>
              </Link>
            </ViewTransition>
          ))}
          <WhyLabel view={view}>
            {view.tags === 'autotag'
              ? 'Its tags, given by AutoTag'
              : 'Its tags, matched using LLM assistance'}
          </WhyLabel>
        </nav>
      </div>
      <div className="great-card">
        <p>
          <Link href={viewHref(workPath(work), view)}>
            <strong title={work.title}>{shortTitle(work.title) ?? work.title}</strong>
          </Link>
          {lineOf(work).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
        <Link href={viewHref('/', view, {work: next.slug})} scroll={false} className="great-next">
          Another work
        </Link>
      </div>
      <link rel="prefetch" as="image" href={pictureUrl(next.picture!.url, 640)} />
    </section>
  )
}
