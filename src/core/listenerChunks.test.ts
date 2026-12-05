import {describe, expect, it} from 'vitest'

import {
  chunkListenerIds,
  LISTENER_IDS_BUDGET,
  LISTENER_URL_LIMIT,
  mergeChunkRows,
} from './listenerChunks'

/**
 * What an id list costs in a listener URL, measured the way `@sanity/client`
 * writes it: `searchParams.append('$ids', JSON.stringify(ids))`. The tests hold
 * the chunker to this rather than to its own arithmetic.
 */
function encodedIdsParam(ids: readonly string[]): number {
  return new URLSearchParams({v: JSON.stringify(ids)}).toString().length - 2
}

/** A Studio-created concept id: a 36-character UUID. */
const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const uuids = (count: number): string[] => Array.from({length: count}, (_, i) => uuid(i))

describe('chunkListenerIds', () => {
  it('returns no chunks for no ids, so no listener is opened', () => {
    expect(chunkListenerIds([])).toEqual([])
  })

  it('keeps a list that fits in a single chunk', () => {
    const ids = uuids(10)
    expect(chunkListenerIds(ids)).toEqual([ids])
  })

  it('keeps every chunk within the budget, measured as the client encodes it', () => {
    const chunks = chunkListenerIds(uuids(1000), 2000)
    expect(chunks.length).toBeGreaterThan(1)
    chunks.forEach((chunk) => expect(encodedIdsParam(chunk)).toBeLessThanOrEqual(2000))
  })

  it('loses, repeats and reorders nothing', () => {
    const ids = uuids(1000)
    expect(chunkListenerIds(ids, 2000).flat()).toEqual(ids)
  })

  it('fills each chunk before starting the next, so it opens no more listeners than it must', () => {
    const chunks = chunkListenerIds(uuids(1000), 2000)
    // Every chunk but the last would go over the budget with the next id added.
    for (let i = 0; i < chunks.length - 1; i++) {
      const withNext = [...chunks[i], chunks[i + 1][0]]
      expect(encodedIdsParam(withNext)).toBeGreaterThan(2000)
    }
  })

  it('counts ids by their encoded length, not by how many there are', () => {
    // Ids are not all UUIDs: imported concepts in the dev dataset carry
    // 32-character hex ids, and a custom id can run to 128 characters.
    // The same number of ids, at about 13 and 130 encoded characters apiece.
    const short = Array.from({length: 100}, (_, i) => `c${i}`)
    const long = Array.from({length: 100}, (_, i) => `${'x'.repeat(120)}${i}`)
    expect(chunkListenerIds(short, 2000)).toHaveLength(1)
    expect(chunkListenerIds(long, 2000).length).toBeGreaterThan(5)
  })

  it('gives an id that alone exceeds the budget a chunk of its own rather than dropping it', () => {
    const huge = 'x'.repeat(500)
    expect(chunkListenerIds(['a', huge, 'b'], 100)).toEqual([['a'], [huge], ['b']])
  })

  it('is deterministic, because the chunks become listener params', () => {
    const ids = uuids(700)
    expect(chunkListenerIds(ids)).toEqual(chunkListenerIds(ids))
  })

  describe('at the default budget', () => {
    // Observed 2026-12-04 against the API: a listener carrying 323 UUIDs in
    // `references($ids)` was refused with "Query too large for listener", 322
    // was accepted. The budget has to stay well clear of that.
    it('splits the 400-concept scheme that failed in the Studio', () => {
      const chunks = chunkListenerIds(uuids(400))
      expect(chunks).toHaveLength(2)
      chunks.forEach((chunk) => expect(chunk.length).toBeLessThan(323))
    })

    it('leaves room under the client cap for the rest of the URL', () => {
      expect(LISTENER_IDS_BUDGET).toBeLessThan(LISTENER_URL_LIMIT)
      // The rest is the host, API version, dataset, listen query and options:
      // 275 characters for the usage listener against `dev`. A 64-character
      // dataset name and a listen query several times longer still fit.
      expect(LISTENER_URL_LIMIT - LISTENER_IDS_BUDGET).toBeGreaterThanOrEqual(2000)
    })
  })
})

describe('mergeChunkRows', () => {
  type Row = {id: string; uses: number}
  const a: Row = {id: 'a', uses: 1}
  const b: Row = {id: 'b', uses: 2}
  const c: Row = {id: 'c', uses: 0}

  it('has no answer until every chunk has answered', () => {
    // A partial answer would draw every concept in the silent chunk as unused,
    // or as never published: a missing row reads as a fact, not as a gap.
    expect(mergeChunkRows([[a], undefined], null)).toBeUndefined()
  })

  it('has no answer while a chunk is silent, even with an earlier answer to hand', () => {
    // Whether the earlier answer stays on screen meanwhile is the watch's
    // call. This only says the new one is not whole.
    expect(mergeChunkRows([[a, b, c], undefined], [a, b])).toBeUndefined()
  })

  it('joins the chunks in order once every one has answered', () => {
    expect(mergeChunkRows([[a], [b, c]], null)).toEqual([a, b, c])
  })

  it('treats a chunk that matched nothing as an answer', () => {
    expect(mergeChunkRows([[a], []], null)).toEqual([a])
  })

  it('answers no chunks with no rows: there was nothing to ask', () => {
    expect(mergeChunkRows([], null)).toEqual([])
  })

  it('keeps the previous array when a refetch brings back the same rows', () => {
    // Every mutation in a chunk refetches it. An unchanged answer must not
    // hand the rows a new object, or each of them re-renders for nothing.
    const previous = [a, b, c]
    expect(mergeChunkRows([[{...a}], [{...b}, {...c}]], previous)).toBe(previous)
  })

  it('returns a new array when any row has changed', () => {
    const previous = [a, b]
    const merged = mergeChunkRows([[a], [{...b, uses: 3}]], previous)
    expect(merged).not.toBe(previous)
    expect(merged).toEqual([a, {...b, uses: 3}])
  })
})
