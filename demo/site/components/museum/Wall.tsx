import Link from 'next/link'
import type {CSSProperties, ReactNode} from 'react'

import {METER} from '../../lib/meter.ts'
import type {Work} from '../../lib/museum.ts'
import {drawnAt, howNear, hung, length, type Near} from '../../lib/size.ts'
import {param, viewHref, type SearchParams, type View} from '../../lib/view.ts'
import {count} from '../../lib/words-for.ts'
import {WhyLabel} from '../Why.tsx'
import {Figure, FIGURES} from './Figure.tsx'
import {workPath} from './links.ts'
import {More} from './More.tsx'
import {Picture} from './Picture.tsx'

/** How a wall is hung: at real size, from across the room or up close, or all at one size. */
export type Hanging = Near | 'same'

/** How tall every work is where they're all one size, in the same way. */
const SAME = {phone: 150, wide: 210}

/** How many are hung at a time. */
const BATCH = 60

/** What an address asks of a wall. */
export function readWall(params: SearchParams, works: readonly Work[]) {
  const asked = param(params, 'wall')
  const usual = howNear(works)
  const hanging: Hanging = asked === 'far' || asked === 'close' || asked === 'same' ? asked : usual
  const show = Math.max(BATCH, Math.min(works.length, Number(param(params, 'show')) || BATCH))
  return {
    hanging,
    usual,
    shown: works.slice(0, show),
    /** What the page's other controls have to keep. */
    kept: {
      ...(hanging === usual ? {} : {wall: hanging}),
      ...(show > BATCH ? {show: String(show)} : {}),
    } as Record<string, string>,
  }
}

const WAYS: readonly [Hanging, string][] = [
  ['far', 'Across the room'],
  ['close', 'Up close'],
  ['same', 'All one size'],
]

/**
 * #### Wall
 * Works beside each other, standing on a ledge, so that their heights can be compared. A person or
 * a hand is there to measure by, and a rule stays in view on the bar.
 */
export function Wall({
  works,
  wall: {hanging, usual, shown},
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
      ...(to === usual ? {} : {wall: to}),
      ...(show && show > BATCH ? {show: String(show)} : {}),
    })
  const next = Math.min(works.length, shown.length + BATCH)
  return (
    <section className={`wall is-${hanging}`} aria-labelledby="wall">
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
          {hanging === 'same' ? (
            'Not at real size'
          ) : (
            <>
              <span className="measure-rule" aria-hidden="true" />
              <span className="unseen">At about real size beside each other. The rule is </span>
              {hanging === 'far' ? '50 cm' : '10 cm'}
            </>
          )}
        </p>
      </div>
      <ul className="works">
        {hanging !== 'same' && (
          <li className="hung is-figure" aria-hidden="true">
            <Figure kind={hanging === 'far' ? 'person' : 'hand'} />
            <p className="label">
              {hanging === 'far' ? 'A person, ' : 'A hand, '}
              {FIGURES[hanging === 'far' ? 'person' : 'hand'].said}
            </p>
          </li>
        )}
        {shown.map((work, at) => (
          <Hung key={work.id} work={work} hanging={hanging} view={view} first={at < 3}>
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
  hanging,
  view,
  first = false,
  children,
}: {
  work: Work
  hanging: Hanging
  view: View
  first?: boolean
  children?: ReactNode
}) {
  const {title, place, record, picture, height} = work
  const real = hung(work)
  const drawn = real && hanging !== 'same' ? drawnAt(real, hanging) : undefined
  const isUnknown = hanging !== 'same' && !real

  let wide: {phone: number; wide: number}
  let style: CSSProperties
  if (drawn && hanging !== 'same') {
    const {wide: usual, phone = usual} = drawn
    const meter = METER[hanging]
    wide = {phone: phone.width * meter.phone, wide: usual.width * meter.wide}
    style = {
      '--w': round(usual.width),
      '--h': round(usual.height),
      ...(drawn.phone ? {'--pw': round(phone.width), '--ph': round(phone.height)} : {}),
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
          <strong>{title}</strong>
          <span>{[place, record.date].filter(Boolean).join(', ')}</span>
          {height !== undefined && hanging !== 'same' && <span>About {length(height)} high</span>}
          {drawn?.isSmaller && (
            <span className="label-note">
              Drawn smaller than it is, to fit
              {real!.width > real!.height && `. It’s ${length(real!.width)} wide`}
            </span>
          )}
          {drawn?.phone && !drawn.isSmaller && (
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
