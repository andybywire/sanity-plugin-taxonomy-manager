import type {Museum} from './museum.ts'
import {drawPlan, everyRoom, type Building, type PlanRoom, type PlanShape} from './plan.ts'
import type {Concept} from './vocabulary.ts'

/**
 * #### Building
 * The museum's plan at the widths a screen can have: each is worked out for the narrowest screen
 * it's for, and is drawn larger as the screen gets wider.
 */
export const SHAPES = {
  phone: {width: 300, height: 1900, across: 1, sizes: {least: 14, most: 26, wing: 22}},
  small: {width: 460, height: 1300, across: 1, sizes: {least: 14, most: 28, wing: 24}},
  middle: {width: 780, height: 960, across: 2, sizes: {least: 13, most: 30, wing: 23}},
  wide: {width: 1200, height: 640, across: 4, sizes: {least: 13.25, most: 34, wing: 23}},
} as const satisfies Readonly<Record<string, PlanShape>>
export type Width = keyof typeof SHAPES
export const PLAN_WIDTHS = Object.keys(SHAPES) as Width[]

export type Plan = {
  wings: readonly PlanRoom[]
  buildings: Readonly<Record<Width, Building>>
  /** The theme each room is for. */
  themeOf: ReadonlyMap<string, Concept>
}

/** #### Wings Of: the vocabulary's tree as wings and rooms, with how many works each has. */
export function wingsOf(
  {vocabulary, within, directly}: Pick<Museum, 'vocabulary' | 'within' | 'directly'>,
  note?: (theme: Concept) => string | undefined,
): {wings: PlanRoom[]; themeOf: Map<string, Concept>} {
  const themeOf = new Map<string, Concept>()
  const roomOf = (theme: Concept, above: readonly Concept[]): PlanRoom => {
    const id = [...above, theme].map(({slug}) => slug).join('/')
    themeOf.set(id, theme)
    const more = note?.(theme)
    return {
      id,
      name: theme.label,
      count: within(theme).length,
      own: directly(theme).length,
      ...(more ? {note: more} : {}),
      // Safe on a loop, which the Studio lets an editor make.
      rooms: theme.narrower
        .filter((one) => one !== theme && !above.includes(one))
        .map((one) => roomOf(one, [...above, theme])),
    }
  }
  return {wings: vocabulary.tops.map((theme) => roomOf(theme, [])), themeOf}
}

const drawn = new Map<string, Plan['buildings']>()

/**
 * #### Plan Of
 * A museum's plan at every width. A tenth of a second's work, so the last few are kept: the same
 * rooms with the same works always make the same building.
 */
export function planOf(museum: Museum, note?: (theme: Concept) => string | undefined): Plan {
  const {wings, themeOf} = wingsOf(museum, note)
  const key = JSON.stringify(
    wings
      .flatMap(everyRoom)
      .map(({id, name, count, own, note: more}) => [id, name, count, own, more]),
  )
  let buildings = drawn.get(key)
  if (!buildings) {
    buildings = Object.fromEntries(
      PLAN_WIDTHS.map((width) => [width, drawPlan(wings, SHAPES[width])]),
    ) as Plan['buildings']
    if (drawn.size >= 6) drawn.delete(drawn.keys().next().value!)
    drawn.set(key, buildings)
  }
  return {wings, buildings, themeOf}
}
