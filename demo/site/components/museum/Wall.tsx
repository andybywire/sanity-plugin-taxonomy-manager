import Link from 'next/link'
import type {CSSProperties, ReactNode} from 'react'

import {across, drawnAt, suited, type Scale} from '../../lib/meter.ts'
import type {Work} from '../../lib/museum.ts'
import {hung, length, shortTitle} from '../../lib/size.ts'
import {param, viewHref, type SearchParams, type View} from '../../lib/view.ts'
import {count} from '../../lib/words-for.ts'
import {WhyLabel} from '../Why.tsx'
import {Figure, FIGURES} from './Figure.tsx'
import {workPath} from './links.ts'
import {More} from './More.tsx'
import {Picture} from './Picture.tsx'

/** How a wall is hung: at the scale that suits it, from across the room, or all at one size. */
export type Hanging = 'close' | 'far' | 'same'

/** How tall every work is where they're all one size, in the same way. */
const SAME = {phone: 150, wide: 210}

/** How many are hung at a time. */
const BATCH = 60

/** What an address asks of a wall. */
export function readWall(params: SearchParams, works: readonly Work[]) {
  const asked = param(params, 'wall')
  const hanging: Hanging = asked === 'far' || asked === 'same' ? asked : 'close'
  const show = Math.max(BATCH, Math.min(works.length, Number(param(params, 'show')) || BATCH))
  return {
    hanging,
    scale: hanging === 'same' ? undefined : hanging === 'far' ? across(works) : suited(works),
    shown: works.slice(0, show),
    /** What the page's other controls have to keep. */
    kept: {
      ...(hanging === 'close' ? {} : {wall: hanging}),
      ...(show > BATCH ? {show: String(show)} : {}),
    } as Record<string, string>,
  }
}

const WAYS: readonly [Hanging, string][] = [
  ['close', 'Up close'],
  ['far', 'Across the room'],
  ['same', 'All one size'],
]

/**
 * #### Wall
 * Works beside each other, standing on a ledge, so that their heights can be compared. A person, a
 * hand or a coin is there to measure by, and a rule stays in view on the bar.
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
      ...(to === 'close' ? {} : {wall: to}),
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
        {scale && (
          <li
            className="hung is-figure"
            aria-hidden="true"
            style={{'--tall': FIGURES[scale.measure].height} as CSSProperties}
          >
            <Figure kind={scale.measure} />
            <p className="label">
              A {scale.measure}, {FIGURES[scale.measure].said}
            </p>
          </li>
        )}
        {shown.map((work, at) => (
          <Hung key={work.id} work={work} scale={scale} view={view} first={at < 3}>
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
  first = false,
  children,
}: {
  work: Work
  /** None where works are all one size. */
  scale?: Scale
  view: View
  first?: boolean
  children?: ReactNode
}) {
  const {title, place, record, picture, height} = work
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
          {picture ? (
            <Picture picture={picture} drawn={wide} cropped first={first} />
          ) : (
            <span>No picture</span>
          )}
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
          <span>{[place, record.date].filter(Boolean).join(', ')}</span>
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
