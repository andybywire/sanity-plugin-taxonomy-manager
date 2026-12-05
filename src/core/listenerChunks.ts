/**
 * #### Listener Ids
 * How a list of concept ids is split so that each piece fits in a listener.
 *
 * The watches that wake only for the concepts on screen pass those ids to
 * Studio's `listenQuery` as `$ids`. Studio sends the same params to the
 * listener as to the fetch, and the listener is an EventSource, so they travel
 * in its URL. `@sanity/client` refuses to open one longer than
 * {@link LISTENER_URL_LIMIT} characters: it throws "Query too large for
 * listener" before any request is made.
 *
 * **Observed 2026-12-04**, not inferred: against the API, a `references($ids)`
 * listener carrying 322 UUIDs opened and 323 was refused; `_id in $ids` held
 * 325. Each UUID costs 45 characters once JSON-encoded and URL-encoded. The
 * limit is the client's alone — the API itself accepted a 45,195-character
 * listener URL — and the fetch side has none, because the client POSTs a long
 * query. So only the listener needs the ids split, and splitting them is all
 * this does: each chunk gets a listener of its own.
 *
 * Pure: reads its arguments and returns new arrays.
 */

/** The longest listener URL `@sanity/client` will open, in characters. */
export const LISTENER_URL_LIMIT = 14_800

/**
 * The most characters one chunk's `$ids` may take in a listener URL, encoded.
 *
 * About 266 UUIDs. The rest of the URL — host, API version, dataset, the
 * listen query and its options — needs whatever is left, which was 275
 * characters for the usage listener against `dev`. The margin is there for
 * the parts that vary between Studios and between watches: a dataset name can
 * run to 64 characters, an API host can be custom, and a listen query can be
 * several times longer than today's without coming close.
 */
export const LISTENER_IDS_BUDGET = 12_000

/** Characters a string takes as a URL query value, encoded the way the client encodes it. */
function encodedLength(value: string): number {
  return new URLSearchParams({v: value}).toString().length - 2
}

const BRACKETS = encodedLength('[]')
const COMMA = encodedLength(',')

/**
 * #### Chunk Listener Ids
 * Split `ids` into consecutive runs whose `$ids` parameter, as the client
 * writes it (`JSON.stringify`, then URL-encoded), stays within `budget`.
 *
 * Measured in encoded characters rather than counted, because ids are not all
 * UUIDs: imported concepts in the dev dataset carry 32-character hex ids, and
 * a custom id can run to 128.
 *
 * Each chunk is filled before the next is started, so it opens no more
 * listeners than the budget forces. Order is kept and nothing is dropped; an
 * id too long to fit any chunk gets one to itself, where the client, not this,
 * will refuse it. The result is deterministic, which matters because each
 * chunk becomes a listener's params: the same ids must give the same chunks,
 * or every render would resubscribe.
 *
 * No ids gives no chunks — no listener at all, rather than one asking about an
 * empty list.
 */
export function chunkListenerIds(
  ids: readonly string[],
  budget: number = LISTENER_IDS_BUDGET,
): string[][] {
  const chunks: string[][] = []
  let chunk: string[] = []
  let size = BRACKETS
  for (const id of ids) {
    const cost = encodedLength(JSON.stringify(id))
    if (chunk.length > 0 && size + COMMA + cost > budget) {
      chunks.push(chunk)
      chunk = []
      size = BRACKETS
    }
    size += (chunk.length > 0 ? COMMA : 0) + cost
    chunk.push(id)
  }
  if (chunk.length > 0) chunks.push(chunk)
  return chunks
}

/**
 * #### Merge Chunk Rows
 * One answer from the answers of every chunk's listener: what a watch hands
 * its view.
 *
 * `chunks` holds each chunk's latest rows, in chunk order, or `undefined` for
 * a chunk that has not answered yet. `previous` is what the watch last
 * returned, or `null` if it has returned nothing.
 *
 * - **Nothing partial.** While any chunk is silent there is no answer, and
 *   this returns `undefined`. A missing row is not read as a gap: the Stats
 *   view draws it as an unused concept, and the Tree View as a concept with no
 *   published version. So half an answer would not be half right; it would be
 *   wrong about every concept in the chunks still to come.
 * - **No chunks is an answer**: no ids, so no rows.
 * - **An unchanged answer keeps its identity.** Every mutation a chunk's
 *   listener sees refetches that chunk, and most change nothing on screen.
 *   Returning `previous` when the rows are the same is what stops every row
 *   re-rendering on each of them. Compared as JSON, since the rows are plain
 *   JSON from one query, whose fields always come back in the same order.
 */
export function mergeChunkRows<Row>(
  chunks: ReadonlyArray<readonly Row[] | undefined>,
  previous: readonly Row[] | null,
): readonly Row[] | undefined {
  const merged: Row[] = []
  for (const rows of chunks) {
    if (rows === undefined) return undefined
    merged.push(...rows)
  }
  if (previous !== null && JSON.stringify(previous) === JSON.stringify(merged)) return previous
  return merged
}
