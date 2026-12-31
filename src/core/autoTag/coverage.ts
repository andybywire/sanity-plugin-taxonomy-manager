/**
 * #### Coverage
 * Which document types the dataset's embeddings projection names, learned
 * with one ordinary query and no semantic search (D2 in
 * `session-1-decisions.md`). Plus the shape of the settings the projection
 * comes from.
 *
 * **Measured on `autotag`, 2026-12-07:** a type-conditional projection,
 * applied to a document in an ordinary query, returns the named type's fields,
 * as `null` where a field is empty, and `{}` for a type it leaves out. So a
 * sample that returns any key is `projected`, one that returns none is
 * `unprojected`, and a type with no document to sample is `unknown`.
 *
 * **Unprojected is not unembedded** (D19). Two searches on `autotag` found a
 * type the projection leaves out still embedded from its own text, against
 * Sanity's documentation: a concept scheme scored 8.56 against a query matching
 * its title and 5.98 against an unrelated one. Most likely, a document the
 * projection leaves empty is embedded whole. So coverage says how a type is
 * embedded, from the projection or whole, and readiness warns about the
 * second rather than blocking it.
 *
 * Pure.
 */

import type {Coverage, EmbeddingsSettings} from './readiness'

/**
 * True when `projection`, trimmed, is one object projection: it opens with
 * `{` and that brace closes at the end. Braces inside strings don't count.
 */
export function isObjectProjection(projection: string): boolean {
  const text = projection.trim()
  if (!text.startsWith('{')) return false
  let depth = 0
  let quote: string | null = null
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\') i += 1
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") quote = ch
    else if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0 && i !== text.length - 1) return false
    }
  }
  return depth === 0
}

/**
 * #### Coverage Query
 * One query testing every type: each applies the projection to one sample
 * document of its type. Type names go in as parameters; the projection, which
 * is the dataset's own setting, is written into the query.
 *
 * @throws Error when the projection isn't one object projection, rather than
 *   build a query that means something else
 */
export function coverageQuery(
  types: readonly string[],
  projection: string,
): {query: string; params: Record<string, string>} {
  if (!isObjectProjection(projection)) {
    throw new Error('[autoTag] the embeddings projection is not an object projection')
  }
  const text = projection.trim()
  const params = Object.fromEntries(types.map((type, i) => [`t${i}`, type]))
  const parts = types.map((_, i) => `"t${i}": *[_type == $t${i}][0]${text}`)
  return {query: `{${parts.join(', ')}}`, params}
}

/** #### Coverage From Result: each type's coverage, from the coverage query's answer. */
export function coverageFromResult(
  types: readonly string[],
  result: Readonly<Record<string, unknown>> | null,
): Map<string, Coverage> {
  return new Map(
    types.map((type, i): [string, Coverage] => {
      const sample = result?.[`t${i}`]
      if (sample === null || sample === undefined || typeof sample !== 'object') {
        return [type, 'unknown']
      }
      return [type, Object.keys(sample).length > 0 ? 'projected' : 'unprojected']
    }),
  )
}

/**
 * #### Projected Fields From Result
 * The names of the fields the projection outputs for each type it names, from
 * the coverage query's samples (#277): what readiness checks a tag field
 * against. A type whose sample came back empty, or with no sample, isn't
 * listed. A field renamed or folded into another by the projection shows under
 * its new name.
 */
export function projectedFieldsFromResult(
  types: readonly string[],
  result: Readonly<Record<string, unknown>> | null,
): Map<string, string[]> {
  return new Map(
    types.flatMap((type, i): [string, string[]][] => {
      const sample = result?.[`t${i}`]
      if (sample === null || typeof sample !== 'object' || Array.isArray(sample)) return []
      const names = Object.keys(sample)
      return names.length > 0 ? [[type, names]] : []
    }),
  )
}

const STATUSES = new Set(['ready', 'updating', 'error'])

/**
 * #### Parse Embeddings Settings
 * The project API's answer as {@link EmbeddingsSettings}, or `null` for
 * anything it doesn't recognize, which the panel treats as unknown (D17). A
 * missing or blank projection is none: the whole document is embedded.
 */
export function parseEmbeddingsSettings(raw: unknown): EmbeddingsSettings | null {
  if (!raw || typeof raw !== 'object') return null
  const {enabled, projection, status} = raw as Record<string, unknown>
  if (typeof enabled !== 'boolean') return null
  if (!enabled) return {enabled: false, projection: null, status: 'ready'}
  if (typeof status !== 'string' || !STATUSES.has(status)) return null
  return {
    enabled: true,
    projection: typeof projection === 'string' && projection.trim() ? projection : null,
    status: status as EmbeddingsSettings['status'],
  }
}
