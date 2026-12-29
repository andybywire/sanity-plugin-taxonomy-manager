import type {Work} from './museum.ts'
import {hung, type Hung} from './size.ts'

/**
 * #### Scale
 * How large a wall's works are drawn. Everything on a wall is to one scale, and the scale suits the
 * room: a typical work in it is a good size to look at, whether it's a coin or a tapestry. So the
 * thing to measure by changes too, from a person to a hand to a coin.
 */
export type Measure = 'person' | 'hand' | 'coin'
export type Scale = {
  /** How many CSS pixels a meter is, on a wide screen and on a phone. */
  meter: {wide: number; phone: number}
  measure: Measure
  /** The length of the rule on the bar, in meters. */
  rule: number
}

/** How tall a typical work is drawn, in CSS pixels, on a wide screen. */
const TYPICAL = 230
/** How much smaller everything is on a phone. */
const PHONE = 0.6
/** Across the room, a person stands beside the works, whatever they are. */
const ACROSS = 240

const RULES = [1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002]

/** The largest that's no longer than this, in pixels. */
const RULE = 130

const scaleOf = (exact: number): Scale => {
  // To two figures, so that a wall doesn't shift when one work joins it.
  const digits = 10 ** Math.floor(Math.log10(exact) - 1)
  const wide = Math.round(exact / digits) * digits
  return {
    meter: {wide, phone: Math.round(wide * PHONE)},
    measure: wide <= ACROSS ? 'person' : wide <= 1700 ? 'hand' : 'coin',
    rule: RULES.find((one) => one * wide <= RULE) ?? RULES.at(-1)!,
  }
}

/** The middle height of the works that have one, or between the two in the middle. */
const middle = (works: readonly Pick<Work, 'height'>[]): number | undefined => {
  const heights = works.flatMap(({height}) => height ?? []).sort((a, b) => a - b)
  if (heights.length === 0) return undefined
  const [low, high] = [Math.floor, Math.ceil].map((to) => heights[to((heights.length - 1) / 2)])
  return Math.sqrt(low * high)
}

/** As many as a wall has at first. */
const FIRST = 60

/**
 * A typical height, for the room and for what's seen of it first. The oldest things in a large room
 * are often its smallest, and a scale for its paintings alone would open on specks.
 */
const typical = (works: readonly Pick<Work, 'height'>[]): number => {
  const all = middle(works) ?? 1
  return Math.sqrt(all * (middle(works.slice(0, FIRST)) ?? all))
}

/** #### Suited: the scale that suits a room's works. */
export const suited = (works: readonly Pick<Work, 'height'>[]): Scale =>
  scaleOf(TYPICAL / Math.max(0.01, Math.min(2.5, typical(works))))

/** #### Across: the scale from across the room, or from further back where that's near already. */
export const across = (works: readonly Pick<Work, 'height'>[]): Scale =>
  scaleOf(suited(works).meter.wide <= ACROSS * 1.25 ? ACROSS / 2 : ACROSS)

/** The largest that a wall has room for, in CSS pixels. */
const ROOM = {wide: {width: 1150, height: 640}, phone: {width: 335, height: 420}}

/**
 * #### Drawn At
 * How large to draw a work on a wall, in meters of the wall's scale: its real size, or as much of
 * that as there's room for. `phone` is there only where it's different.
 */
export function drawnAt(
  real: Hung,
  {meter}: Scale,
): {wide: Hung; phone?: Hung; isSmaller: boolean; isSmallerOnPhone: boolean} {
  const within = (screen: 'wide' | 'phone') => {
    const by = Math.min(
      1,
      ROOM[screen].width / (real.width * meter[screen]),
      ROOM[screen].height / (real.height * meter[screen]),
    )
    return {by, size: {width: real.width * by, height: real.height * by}}
  }
  const [wide, phone] = [within('wide'), within('phone')]
  return {
    wide: wide.size,
    ...(phone.by === wide.by ? {} : {phone: phone.size}),
    isSmaller: wide.by < 1,
    isSmallerOnPhone: phone.by < 1,
  }
}
