/**
 * What a front matter value is: text, a date (`2026-10-04`), a place (`38.57, -7.91`), or
 * documents by slug, split at `|`, with what their ids start with.
 */
export type FieldKind = 'text' | 'date' | 'place' | {references: string}

/** #### Field Value: front matter's text as the value its field holds, or what's wrong with it. */
export function fieldValue(kind: FieldKind, text: string): {value: unknown} | {problem: string} {
  if (kind === 'text') return {value: text}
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
  const slugs = text
    .split('|')
    .map((slug) => slug.trim())
    .filter(Boolean)
  return {
    value: slugs.map((slug) => ({_key: slug, _type: 'reference', _ref: kind.references + slug})),
  }
}
