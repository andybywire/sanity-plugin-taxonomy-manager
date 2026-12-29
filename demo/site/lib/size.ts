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

/** Longer than this, and a title is a paragraph under a small picture. */
const LONG = 62

/**
 * #### Short Title
 * A title as a wall's label has it. A long one stops at its first natural break, or else at a word,
 * and says that there's more. `undefined` if the whole of it is short enough.
 */
export function shortTitle(title: string): string | undefined {
  if (title.length <= LONG) return undefined
  const start = title.slice(0, LONG)
  const breaks = [...start.matchAll(/(?:\s*[;:(]|,? from (?:a|the) |, )/g)].map(({index}) => index)
  const at = breaks.filter((one) => one >= 14).at(-1) ?? start.lastIndexOf(' ')
  return `${title
    .slice(0, at)
    .trimEnd()
    .replace(/[,;:]$/, '')}…`
}
