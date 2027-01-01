import type {ImportDocument} from './manifest.ts'
import {tagValues, type TagField} from './update-plan.ts'

/**
 * #### States
 * The versions of itself a package can be loaded as, each replacing whatever is there.
 *
 * - **`untagged`:** its documents and vocabulary, for running AutoTag from the start.
 * - **`first-run`:** the tags AutoTag gave, published, with the scores it gave them from, for
 *   looking after a vocabulary without spending a run.
 * - **`reviewed`:** the tags its documents were written to have, and the same scores. What the demo
 *   sites show.
 */
export const STATES = ['untagged', 'first-run', 'reviewed'] as const
export type State = (typeof STATES)[number]

/**
 * #### Saved Record
 * One of AutoTag's records as a state keeps it: its scores and settings, and nothing that belongs to
 * the dataset it came from. Pins and blocks go, since a person made them after the run. So does what a
 * scheme remembers of its drafts and release, which a load leaves neither of.
 */
export function savedRecord({
  _rev,
  _createdAt,
  _updatedAt,
  ...record
}: ImportDocument): ImportDocument {
  const saved = record as ImportDocument
  if ('marks' in saved) return {...saved, marks: []}
  return {...saved, drafted: null, staged: null}
}

/** Tags by field, as concepts' labels. */
export type Tags = Readonly<Record<string, readonly string[]>>

export type Tagged = {documents: ImportDocument[]; left: string[]; problems: string[]}

/** A document's `<type>/<slug>`. A Shopify product keeps its slug in `store`. */
export const keyOf = ({_type, slug, store}: ImportDocument) =>
  `${_type}/${(slug ?? store?.slug)?.current}`

/**
 * #### Tagged State
 * A package's documents with tags on them, and AutoTag's records of its run. A document of a type
 * with no tag fields is left as it is.
 *
 * @param imported - the package's documents, untagged
 * @param fields - each content type's tag fields
 * @param concepts - each concept's document id and identifier, by label
 * @param tagsOf - a document's tags, by its key, or `null` where they aren't known
 * @returns `left` has the tags that don't fit their field, and `problems` what should stop a load
 */
export function taggedState(
  imported: readonly ImportDocument[],
  fields: Readonly<Record<string, readonly TagField[]>>,
  concepts: ReadonlyMap<string, {id: string; conceptId: string}>,
  tagsOf: (key: string, document: ImportDocument) => Tags | null,
  records: readonly ImportDocument[],
): Tagged {
  const left: string[] = []
  const problems: string[] = []
  const documents = imported.map((document) => {
    const tagFields = fields[document._type]
    if (!tagFields) return document
    const key = keyOf(document)
    const tags = tagsOf(key, document)
    if (!tags) {
      problems.push(`${key}: nothing says which tags each of its fields has`)
      return document
    }
    const read = tagValues(key, tags, tagFields, concepts)
    left.push(...read.left)
    return {...document, ...read.values}
  })
  // A score of something the package no longer has would be kept, and never read.
  const ids = new Set(imported.map(({_id}) => _id))
  for (const {_id, concept, scheme} of records)
    if (!ids.has(concept ?? scheme)) problems.push(`${_id} is for nothing in the package`)
  return {documents: [...documents, ...records], left, problems}
}

/** #### Assets Of: the uploaded files documents refer to, which a load can't bring with it. */
export const assetsOf = (documents: readonly ImportDocument[]): string[] => [
  ...new Set(documents.flatMap(({image}) => (image?.asset?._ref ? [image.asset._ref] : []))),
]
