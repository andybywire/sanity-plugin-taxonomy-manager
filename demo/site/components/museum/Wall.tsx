import Link from 'next/link'
import type {CSSProperties, ReactNode} from 'react'

import {drawnAt, suited, type Scale} from '../../lib/meter.ts'
import {lineOf, type Work} from '../../lib/museum.ts'
import {hung, length, shortTitle} from '../../lib/size.ts'
import {param, viewHref, type SearchParams, type View} from '../../lib/view.ts'
import {count} from '../../lib/words-for.ts'
import {WhyLabel} from '../Why.tsx'
import {workPath} from './links.ts'
import {More} from './More.tsx'
import {Picture} from './Picture.tsx'

/** How a wall is hung: all at one size, or all to one scale, which suits it. */
export type Hanging = 'relative' | 'same'

/** How tall every work is where they're all one size, in the same way. */
const SAME = {phone: 150, wide: 210}

/** How many are hung at a time. */
const BATCH = 60

/**
 * What an address asks of a wall. It's all one size unless it says otherwise, which is a better
 * balance of pictures for a first look. An older one may say "far," which is relative size now.
 */
export function readWall(params: SearchParams, works: readonly Work[]) {
  const hanging: Hanging = ['relative', 'far'].includes(param(params, 'wall')) ? 'relative' : 'same'
  const show = Math.max(BATCH, Math.min(works.length, Number(param(params, 'show')) || BATCH))
  return {
    hanging,
    scale: hanging === 'same' ? undefined : suited(works),
    shown: works.slice(0, show),
    /** What the page's other controls have to keep. */
    kept: {
      ...(hanging === 'relative' ? {wall: hanging} : {}),
      ...(show > BATCH ? {show: String(show)} : {}),
    } as Record<string, string>,
  }
}

const WAYS: readonly [Hanging, string][] = [
  ['same', 'All one size'],
  ['relative', 'Relative size'],
]

/**
 * #### Wall
 * Works beside each other, standing on a ledge. At relative size their heights can be compared, and
 * a rule on the bar says what the scale is.
 */
export function Wall({
  works,
  wall: {hanging, scale, shown},
  path,
  view,
  said,
  why,
}: {
  works: readonly Work[]
  wall: ReturnType<typeof readWall>
  /** The page it's on. */
  path: string
  view: View
  /** Their order, after how many there are: "oldest first". */
  said: string
  why: (work: Work) => ReactNode
}) {
  const href = (to: Hanging, show?: number) =>
    viewHref(path, view, {
      ...(to === 'relative' ? {wall: to} : {}),
      ...(show && show > BATCH ? {show: String(show)} : {}),
    })
  const next = Math.min(works.length, shown.length + BATCH)
  return (
    <section
      className={`wall is-${hanging}`}
      aria-labelledby="wall"
      style={
        scale &&
        ({
          '--wide': `${scale.meter.wide}px`,
          '--phone': `${scale.meter.phone}px`,
          '--rule': scale.rule,
        } as CSSProperties)
      }
    >
      <div className="wall-bar">
        <h2 id="wall">
          {count(works.length, 'work')}
          {works.length > 1 && `, ${said}`}
        </h2>
        <nav aria-label="How large they’re shown">
          {WAYS.map(([to, name]) => (
            <Link
              key={to}
              href={href(to, shown.length)}
              scroll={false}
              replace
              aria-current={to === hanging ? 'true' : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
        <p className="measure">
          {scale ? (
            <>
              <span className="measure-rule" aria-hidden="true" />
              <span className="unseen">
                All to one scale, at about real size beside each other.{' '}
              </span>
              {length(scale.rule)}
            </>
          ) : (
            'Not to scale'
          )}
        </p>
      </div>
      <ul className="works">
        {shown.map((work) => (
          <Hung key={work.id} work={work} scale={scale} view={view}>
            <WhyLabel view={view}>{why(work)}</WhyLabel>
          </Hung>
        ))}
      </ul>
      {shown.length < works.length && (
        <More href={href(hanging, next)}>
          Show {next - shown.length} more of {works.length.toLocaleString('en-US')}
        </More>
      )}
    </section>
  )
}

/** One work on a wall, with its label. All of it is one link, however small the work is. */
export function Hung({
  work,
  scale,
  view,
  children,
}: {
  work: Work
  /** None where works are all one size. */
  scale?: Scale
  view: View
  children?: ReactNode
}) {
  const {title, picture, height} = work
  const real = hung(work)
  const drawn = real && scale && drawnAt(real, scale)
  const isUnknown = scale !== undefined && !real
  const short = shortTitle(title)

  let wide: {phone: number; wide: number}
  let style: CSSProperties
  if (drawn) {
    const {wide: usual, phone = usual} = drawn
    wide = {phone: phone.width * scale.meter.phone, wide: usual.width * scale.meter.wide}
    style = {
      '--w': round(usual.width),
      '--h': round(usual.height),
      ...(drawn.phone ? {'--pw': round(phone.width)} : {}),
    } as CSSProperties
  } else {
    const shape = hung({picture, height: 1})!.width
    // A very long one is as wide as a phone, and not as tall as the rest.
    const by = Math.min(shape, 2.2)
    wide = {phone: SAME.phone * by, wide: SAME.wide * by}
    style = {'--shape': round(shape), '--by': round(by)} as CSSProperties
  }
  return (
    <li className={`hung${isUnknown ? ' is-unknown' : ''}`} style={style}>
      <Link href={viewHref(workPath(work), view)} prefetch={false}>
        <span className={`frame${picture ? '' : ' is-empty'}`}>
          {picture ? <Picture picture={picture} drawn={wide} cropped /> : <span>No picture</span>}
        </span>
        <span className="label">
          {short ? (
            <strong title={title}>
              <span aria-hidden="true">{short}</span>
              <span className="unseen">{title}</span>
            </strong>
          ) : (
            <strong>{title}</strong>
          )}
          {lineOf(work).map((line) => (
            <span key={line}>{line}</span>
          ))}
          {height !== undefined && scale && <span>About {length(height)} high</span>}
          {drawn?.isSmaller && (
            <span className="label-note">
              Drawn smaller than it is, to fit
              {real!.width > real!.height && `. It’s ${length(real!.width)} wide`}
            </span>
          )}
          {drawn?.isSmallerOnPhone && !drawn.isSmaller && (
            <span className="label-note on-phone">Drawn smaller than it is, to fit</span>
          )}
          {isUnknown && <span className="label-note">Size not recorded, so not to scale</span>}
          {!picture && <span className="label-note">No picture</span>}
        </span>
      </Link>
      {children}
    </li>
  )
}

const round = (n: number) => Math.round(n * 10_000) / 10_000
