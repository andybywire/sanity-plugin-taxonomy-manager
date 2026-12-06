/**
 * #### Fingerprints
 * How Auto Tag knows what changed: a run skips a concept whose query hasn't
 * changed and a document whose text hasn't, so it spends no search to learn
 * what it already knows (`auto-tag-direction.md` → Cost).
 *
 * The hash is cyrb53, a small public-domain 53-bit hash, written out as 14 hex
 * digits. It needs no cryptography: it tells versions of one concept's or one
 * document's text apart, and it runs synchronously in the pure core, which the
 * Web Crypto API does not. **Its output is pinned by tests:** every stored
 * fingerprint is one, and a hash that changed would make them all stale.
 *
 * Pure.
 */

import {conceptQueryText, type ConceptText} from './query'

/** #### Hash Text: cyrb53, as 14 lowercase hex digits. */
export function hashText(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0')
}

/**
 * #### Stable Stringify
 * JSON with every object's keys in sorted order, at every depth, so the same
 * content always gives the same text however its keys were written. Array
 * order is kept, since in a document it means something; `undefined` values
 * are dropped, as `JSON.stringify` drops them.
 */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value))
    return `[${value.map((item) => stableStringify(item ?? null)).join(',')}]`
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/** #### Concept Fingerprint: of the exact query text, so any change to it re-queries the concept. */
export function conceptFingerprint(concept: ConceptText): string {
  return hashText(conceptQueryText(concept))
}

/**
 * #### Document Fingerprint
 * Of a document's content: what the embeddings index embeds, ideally its
 * projection's output (D3 in `session-1-decisions.md`). Top-level system keys
 * (`_id`, `_rev`, `_updatedAt` and the rest) are left out, so a save that
 * changes nothing changes nothing here, and so are the fields named in
 * `omit`, such as the tag fields themselves, so tagging a document doesn't
 * make it look changed.
 */
export function documentFingerprint(content: unknown, omit: readonly string[] = []): string {
  if (content === null || typeof content !== 'object' || Array.isArray(content)) {
    return hashText(stableStringify(content))
  }
  const kept = Object.fromEntries(
    Object.entries(content as Record<string, unknown>).filter(
      ([key]) => !key.startsWith('_') && !omit.includes(key),
    ),
  )
  return hashText(stableStringify(kept))
}
