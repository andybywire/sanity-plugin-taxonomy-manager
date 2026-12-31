/**
 * #### When
 * A work's date, as the museum wrote it, read into years so that a wall can go from the oldest to
 * the newest. Years before the common era are negative. **The museum's own words are what's shown:**
 * the years are only for putting works in order.
 */
export type Years = {from: number; to: number}

type Part = 'early' | 'mid' | 'late' | 'first half' | 'second half'

/** Which part of a century a word means, as shares of it. */
const PARTS: Readonly<Record<Part, readonly [number, number]>> = {
  early: [0, 0.33],
  mid: [0.34, 0.66],
  late: [0.67, 1],
  'first half': [0, 0.5],
  'second half': [0.5, 1],
}

const DATE =
  /(?:(early|mid|late|first half|second half)[ -]*(?:of |to |the )*)?(\d+)(?:(s)|(st|nd|rd|th) century)?\s*(BCE|CE)?/gi

/** What isn't a year: a day of the month, and a note in brackets. */
const NOT_YEARS =
  /\b(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.? \d{1,2}(?=,)|\([^)]*\)/gi

type Read = {part?: Part; digits: string; isSpan: boolean; isOrdinal: boolean; era?: string}

function yearsOf({part, digits, isSpan, isOrdinal}: Read, isBefore: boolean): Years {
  const number = Number(digits)
  if (!isSpan && !isOrdinal)
    return isBefore ? {from: -number, to: -number} : {from: number, to: number}
  // "1800s" is a century and "1860s" is ten years. "2nd century" is the 100s.
  const length = isOrdinal || digits.endsWith('00') ? 100 : 10
  const start = isOrdinal ? (number - 1) * 100 : number
  const [first, last] = part ? PARTS[part] : [0, 1]
  const at = (share: number) => Math.round(share * (length - 1))
  // Years before the common era count down, so the early part has the larger numbers.
  return isBefore
    ? {from: -(start + length - 1) + at(first), to: -(start + length - 1) + at(last)}
    : {from: start + at(first), to: start + at(last)}
}

/** #### Read Years: a date's first and last years, or `undefined` if it has none to read. */
export function readYears(text: string): Years | undefined {
  const reads = [...text.replace(NOT_YEARS, '').matchAll(DATE)].map(
    ([, part, digits, s, ordinal, era]): Read => ({
      ...(part ? {part: part.toLowerCase() as Part} : {}),
      digits,
      isSpan: s !== undefined,
      isOrdinal: ordinal !== undefined,
      ...(era ? {era: era.toUpperCase()} : {}),
    }),
  )
  if (reads.length === 0) return undefined
  const years = reads.flatMap((read, at) => {
    // An era after the second of two dates is for both: "c. 1391–1353 BCE".
    const era = read.era ?? reads.slice(at + 1).find((one) => one.era)?.era
    const before = reads[at - 1]
    // "1303–4" and "1788–89" leave out what the first year has said.
    const isShort =
      before !== undefined &&
      era === undefined &&
      !read.isOrdinal &&
      read.digits.length < before.digits.length &&
      before.digits.length > 2
    const digits = isShort
      ? before.digits.slice(0, before.digits.length - read.digits.length) + read.digits
      : read.digits
    return yearsOf({...read, digits}, era === 'BCE')
  })
  return {
    from: Math.min(...years.map(({from}) => from)),
    to: Math.max(...years.map(({to}) => to)),
  }
}
