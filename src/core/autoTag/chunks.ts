/**
 * #### Chunks
 * A document's text, cut into the pieces its own queries read: each chunk is
 * one semantic search, with the chunk as the query, scoring the scheme's
 * concepts (`./shortlist`).
 *
 * Andy's design, from the research (`research/plan.md` → "The reverse
 * direction"): sections at headings, split at paragraph breaks, short
 * neighbors packed together, at most 2,000 characters a query, since a query
 * is read only to about 2,500. Reading only a document's opening missed 71% of
 * the corpus's text and was the weakest way to shortlist; chunking reads all
 * of it. The research's script wasn't kept, so these details are the plugin's
 * (D15 in `session-1-decisions.md`):
 *
 * - **Portable Text:** a block styled `h1`–`h6` opens a section; every other
 *   text block is a paragraph, list items and blockquotes included. Images,
 *   code and custom blocks are skipped.
 * - **Plain text** splits into paragraphs at blank lines.
 * - **Each content field opens a section of its own,** in the order given.
 * - **A section too long for one chunk** splits at paragraph breaks, and each
 *   piece repeats the section's heading, so every query keeps its topic (Andy).
 * - **A paragraph too long alone** splits at sentence ends, then at word
 *   breaks, then, for a single word longer than a chunk, anywhere.
 * - **Short neighbors pack together** while they fit, across sections.
 *
 * Pure.
 */

/** The most characters a chunk may hold: one query's worth. */
export const CHUNK_MAX_CHARS = 2000

const PARAGRAPH_BREAK = '\n\n'
const HEADING_STYLE = /^h[1-6]$/

type Section = {heading: string | null; paragraphs: string[]}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A Portable Text text block's text, its spans joined; `null` for any other block. */
function blockText(value: unknown): {text: string; heading: boolean} | null {
  if (!isRecord(value) || value._type !== 'block' || !Array.isArray(value.children)) return null
  const text = value.children
    .map((child) => (isRecord(child) && typeof child.text === 'string' ? child.text : ''))
    .join('')
    .trim()
  const style = typeof value.style === 'string' ? value.style : 'normal'
  return {text, heading: HEADING_STYLE.test(style)}
}

/** One content field's sections: Portable Text by its headings, plain text as one. */
function fieldSections(value: unknown): Section[] {
  if (typeof value === 'string') {
    const paragraphs = value
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean)
    return paragraphs.length > 0 ? [{heading: null, paragraphs}] : []
  }
  if (!Array.isArray(value)) return []
  const sections: Section[] = []
  let current: Section | null = null
  for (const item of value) {
    const block = blockText(item)
    if (!block || !block.text) continue
    if (block.heading) {
      current = {heading: block.text, paragraphs: []}
      sections.push(current)
    } else {
      if (!current) {
        current = {heading: null, paragraphs: []}
        sections.push(current)
      }
      current.paragraphs.push(block.text)
    }
  }
  return sections
}

/**
 * Pack `parts` greedily, in order, into pieces of at most `max` characters,
 * joined by `separator`. A part longer than `max` alone is first cut by
 * `fallback` into parts that fit.
 */
function packAt(
  parts: readonly string[],
  max: number,
  separator: string,
  fallback: (part: string) => string[],
): string[] {
  const pieces: string[] = []
  let current = ''
  for (const part of parts.flatMap((p) => (p.length > max ? fallback(p) : [p]))) {
    if (!current) current = part
    else if (current.length + separator.length + part.length <= max) {
      current += separator + part
    } else {
      pieces.push(current)
      current = part
    }
  }
  if (current) pieces.push(current)
  return pieces
}

/** Cut a single word longer than `max` into `max`-sized lengths. */
function cutWord(word: string, max: number): string[] {
  const pieces: string[] = []
  for (let i = 0; i < word.length; i += max) pieces.push(word.slice(i, i + max))
  return pieces
}

/** Split a paragraph longer than `max` at sentence ends, then at word breaks. */
function splitParagraph(paragraph: string, max: number): string[] {
  const sentences = paragraph.split(/(?<=[.!?])\s+/).filter(Boolean)
  return packAt(sentences, max, ' ', (sentence) =>
    packAt(sentence.split(/\s+/).filter(Boolean), max, ' ', (word) => cutWord(word, max)),
  )
}

/** A section's pieces, each within `max`, each opening with the section's heading. */
function sectionPieces(section: Section, max: number): string[] {
  const prefix = section.heading ? section.heading + PARAGRAPH_BREAK : ''
  // A heading too long to share a chunk is read as a paragraph of its own.
  if (prefix.length >= max) {
    return sectionPieces(
      {heading: null, paragraphs: [section.heading!, ...section.paragraphs]},
      max,
    )
  }
  if (section.paragraphs.length === 0) return section.heading ? [section.heading] : []
  const room = max - prefix.length
  return packAt(section.paragraphs, room, PARAGRAPH_BREAK, (paragraph) =>
    splitParagraph(paragraph, room),
  ).map((piece) => prefix + piece)
}

/**
 * #### Chunk Content
 * A document's chunks, from its content fields' values in order: Portable
 * Text, plain text, or anything else, which is ignored. No text gives no
 * chunks.
 *
 * @param values - each content field's value, in the field's configured order
 * @param max - the most characters a chunk may hold
 */
export function chunkContent(values: readonly unknown[], max: number = CHUNK_MAX_CHARS): string[] {
  const pieces = values.flatMap(fieldSections).flatMap((section) => sectionPieces(section, max))
  return packAt(pieces, max, PARAGRAPH_BREAK, (piece) => [piece])
}
