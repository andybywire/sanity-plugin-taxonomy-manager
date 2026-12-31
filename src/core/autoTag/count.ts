/**
 * #### Counts In Words
 * How AutoTag writes a number of things, wherever it's read: "1,638 documents",
 * "1 search". One place, so a total reads the same in a tile, a button and a
 * toast (D131).
 *
 * Pure.
 */

/** #### Format Count: "1,638". In English, as the plugin's own words are. */
export const formatCount = (n: number): string => n.toLocaleString('en-US')

/** #### Count Of: "1 document", "1,638 documents". */
export const countOf = (n: number, one: string, many: string): string =>
  `${formatCount(n)} ${n === 1 ? one : many}`

/** What Sanity bills for, by the one name AutoTag gives it: "1 search", "1,200 searches". */
export const searchCount = (n: number): string => countOf(n, 'search', 'searches')
