/**
 * #### Serif
 * How wide each letter of Young Serif is, in thousandths of its size, and how a name breaks into
 * lines. The plan is worked out on the server, where there's no page to measure on. Kerning only
 * ever brings letters closer, so a name is never wider than this says.
 *
 * Measured from the font file by Chrome's canvas.
 */
const WIDTHS: Readonly<Record<string, number>> = {
  ' ': 250,
  '!': 373,
  '"': 402,
  '&': 813,
  "'": 214,
  '(': 454,
  ')': 454,
  ',': 316,
  '-': 511,
  '.': 313,
  '/': 500,
  ':': 313,
  '’': 316,
  '0': 602,
  '1': 397,
  '2': 543,
  '3': 529,
  '4': 575,
  '5': 537,
  '6': 608,
  '7': 572,
  '8': 558,
  '9': 608,
  A: 786,
  B: 719,
  C: 749,
  D: 790,
  E: 755,
  F: 694,
  G: 772,
  H: 898,
  I: 407,
  J: 525,
  K: 798,
  L: 699,
  M: 1036,
  N: 891,
  O: 822,
  P: 700,
  Q: 822,
  R: 798,
  S: 723,
  T: 788,
  U: 808,
  V: 784,
  W: 1207,
  X: 853,
  Y: 794,
  Z: 745,
  a: 619,
  b: 609,
  c: 514,
  d: 619,
  e: 515,
  f: 402,
  g: 522,
  h: 681,
  i: 347,
  j: 303,
  k: 631,
  l: 347,
  m: 1036,
  n: 681,
  o: 574,
  p: 631,
  q: 625,
  r: 530,
  s: 542,
  t: 410,
  u: 659,
  v: 600,
  w: 932,
  x: 603,
  y: 578,
  z: 544,
}
/** For a letter that isn't listed: an accented one's own, and the widest for anything else. */
const widthOf = (letter: string) => WIDTHS[letter] ?? WIDTHS[letter.normalize('NFD')[0]] ?? 1207

/** How wide text is, at a size of 1. */
export const wide = (text: string): number =>
  [...text].reduce((sum, letter) => sum + widthOf(letter), 0) / 1000

/** The parts a line can break between: words, and after a hyphen. */
export const pieces = (name: string): string[] => name.match(/[^\s-]+-?|-/g) ?? []

/** The widest part, at a size of 1. A name can't be set in less. */
export const widestPiece = (name: string): number => Math.max(...pieces(name).map(wide))

/** #### Lines In: how many lines a name takes in a width, as a browser breaks it. */
export function linesIn(name: string, size: number, width: number): number {
  let lines = 1
  let used = 0
  for (const piece of pieces(name)) {
    const needs = wide(piece) * size
    const joins = used > 0 && !isAfterHyphen(name, piece) ? wide(' ') * size : 0
    if (used > 0 && used + joins + needs > width) {
      lines += 1
      used = needs
    } else used += joins + needs
  }
  return lines
}

const isAfterHyphen = (name: string, piece: string) => name.includes(`-${piece}`)
