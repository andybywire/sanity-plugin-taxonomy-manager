/**
 * #### Season
 * A guide's best season is text, "March to May, September to November", and the site draws it in
 * months. This reads one as the other, and only the ways of writing one that it knows. **Text it
 * can't read is given back as it is, never guessed at,** so an editor hears about it.
 */
export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const
/** A month, from 0 for January. */
export type Month = number

/** One unbroken stretch, by its first and last months. One that runs over the new year has `from` after `to`. */
export type Stretch = {from: Month; to: Month}

export type Season = {
  text: string
  /** In the order they're written. None, if the text can't be read. */
  stretches: Stretch[]
  /** Every month in any of them, from January. A month only partly in one counts. */
  months: Month[]
}

/** Part of a month: "early", "mid-", "the first week of". The whole month is drawn. */
const PART = /^(?:(?:early|mid|late)[ -]|(?:the )?(?:first|second|third|fourth|last) (?:week|half) of )/i

const monthIn = (text: string): Month | undefined => {
  const name = text.trim().replace(PART, '').trim().toLowerCase()
  const at = MONTHS.findIndex((month) => month.toLowerCase() === name)
  return at < 0 ? undefined : at
}

const stretchIn = (text: string): Stretch | undefined => {
  const ends = text.split(/\s+to\s+|\s*[–—]\s*/i)
  if (ends.length > 2) return undefined
  const from = monthIn(ends[0])
  const to = monthIn(ends.at(-1)!)
  return from === undefined || to === undefined ? undefined : {from, to}
}

/** The months in a stretch, in the order they come: November, December, January. */
export const monthsIn = ({from, to}: Stretch): Month[] =>
  Array.from({length: ((to - from + 12) % 12) + 1}, (_, at) => (from + at) % 12)

/** #### Read Season: the months a season's text names. All of the text has to make sense. */
export function readSeason(text: string | null | undefined): Season {
  const said = (text ?? '').trim()
  const parts = said ? said.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i) : []
  const stretches = parts.map(stretchIn)
  if (stretches.length === 0 || stretches.includes(undefined))
    return {text: said, stretches: [], months: []}
  const read = stretches as Stretch[]
  const months = [...new Set(read.flatMap(monthsIn))].sort((a, b) => a - b)
  return {text: said, stretches: read, months}
}

/** A season to be drawn on one year, January at the left. */
export type Strip = Stretch & {
  /** How many months of its stretch come before this strip, and how many it has in all. */
  before: number
  whole: number
}

/** #### Strips: a season's stretches as they're drawn. One over the new year is in two. */
export const strips = ({stretches}: Pick<Season, 'stretches'>): Strip[] =>
  stretches
    .flatMap((stretch): Strip[] => {
      const whole = monthsIn(stretch).length
      if (stretch.from <= stretch.to) return [{...stretch, before: 0, whole}]
      return [
        {from: 0, to: stretch.to, before: 12 - stretch.from, whole},
        {from: stretch.from, to: 11, before: 0, whole},
      ]
    })
    .sort((a, b) => a.from - b.from)

/**
 * #### By Season
 * The order the year's rows run in: by the month each season starts, then the shorter first, so
 * the page reads as a staircase. One that can't be read comes last.
 */
export const bySeason = (
  a: {season: Season; title: string},
  b: {season: Season; title: string},
): number => {
  const start = ({stretches}: Season) => Math.min(12, ...stretches.map(({from}) => from))
  return (
    start(a.season) - start(b.season) ||
    a.season.months.length - b.season.months.length ||
    a.title.localeCompare(b.title, 'en')
  )
}
