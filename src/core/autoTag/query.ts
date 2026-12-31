/**
 * #### Concept Query Text
 * What a concept says when it is the query: one semantic search per concept,
 * scoring every document at once (`auto-tag-direction.md` → Matching).
 *
 * The concept's label, definition and example, in that order, joined by blank
 * lines. That's the research's `combined` recipe, which v5's matrix was scored
 * with, less its scope note (#315): a scope note often says what a concept
 * isn't, which pulls the wrong documents in. Andy's preferred order puts the
 * example first; whether order matters in one combined query is unmeasured, so
 * the research's order stands until the dev corpus measures his against it
 * (Andy, 2026-12-06).
 *
 * Only `prefLabel` is required, as it already is. A concept with only a label
 * still tags, with poorer results expected: the research found genus–
 * differentia definitions and short archetype examples moved results more
 * than any ranking rule did, which is what {@link conceptTextNotes} is for.
 *
 * Pure.
 */

/**
 * The fields joined into a concept's query, in order. The projection AutoTag
 * suggests (`./configuration`) embeds the same ones: a concept's own document,
 * scored against its query, is what every match is measured from.
 */
export const QUERY_FIELDS = ['prefLabel', 'definition', 'example'] as const

/** About as far as a semantic query is read, in characters (measured by the research, 2026-10-27). */
export const QUERY_READ_CHARS = 2500

/** The concept fields a query is built from. Any may be missing. */
export type ConceptText = Partial<Record<(typeof QUERY_FIELDS)[number], string | null>>

const present = (value: string | null | undefined) => value?.trim() ?? ''

/** #### Concept Query Text: the non-empty fields, trimmed, joined by blank lines. */
export function conceptQueryText(concept: ConceptText): string {
  return QUERY_FIELDS.map((field) => present(concept[field]))
    .filter(Boolean)
    .join('\n\n')
}

/**
 * #### Has Query Text
 * Whether a concept has anything to match on. A published one without, which
 * only an import or an API write leaves, can't be searched for (D121).
 */
export const hasQueryText = (concept: ConceptText): boolean => conceptQueryText(concept) !== ''

/** Something about a concept's text that will cost it results. */
export type ConceptTextNote = 'no-definition' | 'no-example' | 'too-long'

/**
 * #### Concept Text Notes
 * What a concept's text lacks for tagging: a definition, an example, or a
 * query short enough to be read whole. None blocks a run; the readiness
 * check lists them, and a later Scheme Health panel can encourage the fix.
 */
export function conceptTextNotes(concept: ConceptText): ConceptTextNote[] {
  const notes: ConceptTextNote[] = []
  if (!present(concept.definition)) notes.push('no-definition')
  if (!present(concept.example)) notes.push('no-example')
  if (conceptQueryText(concept).length > QUERY_READ_CHARS) notes.push('too-long')
  return notes
}
