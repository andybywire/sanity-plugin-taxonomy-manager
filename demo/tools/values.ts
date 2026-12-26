/**
 * What a front matter value is: text, a date (`2026-10-04`), a place (`38.57, -7.91`), or
 * documents by slug, split at `|`, with what their ids start with, or how to work an id out. Also a
 * number; a list, split at `|`; and links, each `A title <https://…>`, split at `|`.
 */
export type FieldKind =
  | 'text'
  | 'number'
  | 'date'
  | 'place'
  | 'list'
  | 'links'
  | {references: string | ((slug: string) => string)}

const several = (text: string) =>
  text
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean)

/** #### Field Value: front matter's text as the value its field holds, or what's wrong with it. */
export function fieldValue(kind: FieldKind, text: string): {value: unknown} | {problem: string} {
  if (kind === 'text') return {value: text}
  if (kind === 'number')
    return text.trim() && Number.isFinite(Number(text))
      ? {value: Number(text)}
      : {problem: `"${text}" isn't a number`}
  if (kind === 'list') return {value: several(text)}
  if (kind === 'links') {
    const links = several(text).map((link) => link.match(/^(.+?)\s*<(https:\/\/[^\s>]+)>$/))
    return links.every((link) => link !== null)
      ? {value: links.map(([, title, url], i) => ({_key: `l${i}`, _type: 'source', title, url}))}
      : {problem: `"${text}" isn't links, as in A title <https://example.com>`}
  }
  if (kind === 'date')
    return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text))
      ? {value: text}
      : {problem: `"${text}" isn't a date, as in 2026-10-04`}
  if (kind === 'place') {
    const [lat, lng, ...rest] = text.split(',').map((part) => (part.trim() ? Number(part) : NaN))
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && rest.length === 0
      ? {value: {_type: 'geopoint', lat, lng}}
      : {problem: `"${text}" isn't a latitude and longitude`}
  }
  const {references} = kind
  const idOf = typeof references === 'string' ? (slug: string) => references + slug : references
  return {
    value: several(text).map((slug) => ({_key: slug, _type: 'reference', _ref: idOf(slug)})),
  }
}
