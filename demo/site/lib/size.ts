import type {Work} from './museum.ts'

/**
 * #### Size
 * How large a work is, and how large to draw its picture. **It's about right, and never exact:**
 * where a photograph shows a backdrop, the edges of the work in it were found by a rule.
 */

/** A length as someone would say it: "4 mm", "28 cm", "1.4 m". */
export const length = (meters: number): string =>
  meters < 0.0095
    ? `${Math.round(meters * 1000)} mm`
    : meters < 0.995
      ? `${Math.round(meters * 100)} cm`
      : `${(Math.round(meters * 10) / 10).toFixed(1).replace(/\.0$/, '')} m`

/** In meters. */
export type Hung = {height: number; width: number}

/** How wide a work is for its height, as its picture shows it, without any backdrop. */
export const shapeOf = ({picture}: Pick<Work, 'picture'>): number => {
  if (!picture) return 1
  const {width, height, outline} = picture
  return (width * (outline?.width ?? 1)) / (height * (outline?.height ?? 1))
}

/** #### Hung: a work's height and width on the wall. `undefined` if no size is recorded. */
export const hung = (work: Pick<Work, 'picture' | 'height'>): Hung | undefined =>
  work.height === undefined ? undefined : {height: work.height, width: work.height * shapeOf(work)}

/** How near a wall is seen from: across the room, or up close. */
export type Near = 'far' | 'close'

/** The tallest that most of a room's works can be, for it to be worth standing close. */
const HANDHELD = 0.42

/**
 * #### How Near
 * Where to stand to see a room's works: up close if three in four are small enough to hold.
 * Someone can always choose the other.
 */
export function howNear(works: readonly Pick<Work, 'picture' | 'height'>[]): Near {
  const heights = works.flatMap(({height}) => height ?? []).sort((a, b) => a - b)
  if (heights.length === 0) return 'far'
  return heights[Math.ceil(heights.length * 0.75) - 1] < HANDHELD ? 'close' : 'far'
}

/** The largest that a wall has room for, in meters, on a wide screen and on a phone. */
const ROOM: Readonly<Record<Near, {wide: Hung; phone: Hung}>> = {
  far: {wide: {width: 5, height: 5}, phone: {width: 3, height: 5}},
  close: {wide: {width: 1.15, height: 1.15}, phone: {width: 1.15, height: 1.15}},
}

/**
 * #### Drawn At
 * What to draw a work at, where a wall has no room for it at its real size. `phone` is there only
 * where that's smaller still.
 */
export function drawnAt(real: Hung, near: Near): {wide: Hung; phone?: Hung; isSmaller: boolean} {
  const within = ({width, height}: Hung): Hung => {
    const by = Math.min(1, width / real.width, height / real.height)
    return {width: real.width * by, height: real.height * by}
  }
  const [wide, phone] = [within(ROOM[near].wide), within(ROOM[near].phone)]
  return {
    wide,
    ...(phone.width < wide.width ? {phone} : {}),
    isSmaller: wide.width < real.width,
  }
}
