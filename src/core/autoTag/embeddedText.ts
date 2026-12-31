/**
 * #### Embedded Text
 * Whether Sanity has embedded a document's latest text (D96). A semantic
 * search can return the text each document was embedded with, `_embeddings`,
 * and Rank matches compares it with the document's before it spends the rest
 * of its searches.
 *
 * Measured on `autotag` (2026-12-23, `evidence/embedded-text.json`): every
 * field embedded comes back whole, in one part or several; Portable Text as
 * its blocks joined by a space; an apostrophe as `&#39;`. And on `demo`
 * (2026-12-27, `evidence/embedded-quotes.json`): a quotation mark as `&#34;`, an
 * ampersand as `&amp;`. So any numbered escape is read (D120).
 *
 * **It only says stale when it can compare.** A field it can't read as Sanity
 * does (blocks that aren't text, a nested path, a name the projection made up)
 * says nothing. A projection that gives one field another's name can still
 * mislead it, so a refine is stopped only once for the same text
 * (`driveRefine`). Text added to a field that was empty isn't noticed: nothing
 * comes back for it to differ from.
 *
 * Pure.
 */

/** One field's text, or a piece of it, as Sanity embedded it. */
export type EmbeddedText = {field: string; text: string}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isText = (value: unknown): value is string => typeof value === 'string'

/** #### Embedded Text From: a search row's `_embeddings`, as each part's fields' text. */
export function embeddedTextFrom(embeddings: unknown): EmbeddedText[] {
  if (!Array.isArray(embeddings)) return []
  return embeddings.flatMap((part): EmbeddedText[] => {
    if (!isRecord(part) || !Array.isArray(part.fields) || !Array.isArray(part.fragments)) return []
    const {fields, fragments} = part
    return fields.flatMap((field: unknown, i): EmbeddedText[] => {
      const text: unknown = fragments[i]
      return isText(field) && isText(text) ? [{field, text}] : []
    })
  })
}

/** A field's text as it's embedded, or `null` when that can't be told. */
function textOf(value: unknown): string | null {
  if (isText(value)) return value
  if (!Array.isArray(value)) return null
  const blocks = value.map((block: unknown) => {
    if (!isRecord(block) || block._type !== 'block' || !Array.isArray(block.children)) return null
    const spans = block.children.map((child: unknown) =>
      isRecord(child) && isText(child.text) ? child.text : null,
    )
    return spans.every(isText) ? spans.join('') : null
  })
  return blocks.every(isText) ? blocks.join(' ') : null
}

const NAMED: Record<string, string> = {quot: '"', apos: "'", lt: '<', gt: '>', amp: '&'}

/** The character an escape stands for, or the escape as it is when it stands for none. */
function unescaped(escape: string, decimal?: string, hex?: string, name?: string): string {
  if (name) return NAMED[name] ?? escape
  const code = decimal ? parseInt(decimal, 10) : parseInt(hex ?? '', 16)
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : escape
}

/**
 * Text without its spacing or escapes, neither of which an edit is. Undone until
 * none are left, on both sides, so text that holds an escape of its own still
 * matches: Sanity escapes its ampersand.
 */
function bare(text: string): string {
  let now = text
  for (let before = ''; before !== now;) {
    before = now
    now = now.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, unescaped)
  }
  return now.replace(/\s+/g, '')
}

/**
 * #### Is Embedding Stale
 * Whether the text Sanity embedded is from before an edit to the document. A
 * field returned in one piece has to match exactly, so text added at its end
 * counts; one returned in several, which may overlap, has to hold each.
 *
 * @param document - the document as it is now, as the form or a read gives it
 */
export function isEmbeddingStale(
  document: Readonly<Record<string, unknown>>,
  embedded: readonly EmbeddedText[],
): boolean {
  const pieces = new Map<string, string[]>()
  for (const {field, text} of embedded) {
    pieces.set(field, [...(pieces.get(field) ?? []), bare(text)])
  }
  return [...pieces].some(([field, texts]) => {
    const value = Object.hasOwn(document, field) ? textOf(document[field]) : null
    if (value === null) return false
    const now = bare(value)
    return texts.length === 1 ? texts[0] !== now : texts.some((text) => !now.includes(text))
  })
}
