import type {DemoPackage} from '../registry.ts'

/** What a reset reads of every document in the dataset. */
export type DatasetRow = {
  _id: string
  _type: string
  baseIri?: string | null
  /** A scheme's concepts, top ones included, by id. */
  members?: readonly string[] | null
}

/** Every document but Sanity's own, whose ids start with `_`. Read raw, so drafts are in it. */
export const DATASET_ROWS_QUERY = `*[!(_id in path("_.**"))]{
  _id, _type, baseIri,
  _type == "skosConceptScheme" => {"members": [...coalesce(topConcepts[]._ref, []), ...coalesce(concepts[]._ref, [])]}
}`

export type ResetPlan = {
  /** The package's documents, deleted first: they refer to its concepts. */
  content: DatasetRow[]
  /** Its schemes and concepts, and AutoTag's records of them. */
  taxonomy: DatasetRow[]
  /** What belongs to no package. Never deleted, only reported. */
  unowned: DatasetRow[]
}

const RECORD_PREFIX = 'autoTag.'

/** A draft's or a release version's published id, or the id itself. */
export const publishedId = (id: string) => id.replace(/^(?:drafts|versions\.[^.]+)\./, '')

const isConceptOrScheme = ({_type}: DatasetRow) =>
  _type === 'skosConcept' || _type === 'skosConceptScheme'
const isRecord = ({_id, _type}: DatasetRow) =>
  _id.startsWith(RECORD_PREFIX) &&
  (_type === 'skosConceptAutoTag' || _type === 'skosConceptSchemeAutoTag')
/** Uploaded files, which a reset keeps so images aren't sent again. */
const isAsset = ({_type}: DatasetRow) => _type.startsWith('sanity.')

/**
 * #### Plan Reset
 * What putting a package back takes away: everything of its own in the dataset, whether a load put
 * it there or someone made it in Studio. A re-import alone would leave the second kind.
 *
 * - **A document** belongs to the package that has its type.
 * - **A concept or scheme** belongs to the package its id or its base IRI names. Failing both, a
 *   concept belongs to the package whose scheme holds it, published or in a draft.
 * - **An AutoTag record** goes with its concept or scheme, or by its id when that's already gone.
 *
 * Anything else is left alone. Pure: it reads rows and returns lists.
 */
export function planReset(
  target: DemoPackage,
  packages: readonly DemoPackage[],
  rows: readonly DatasetRow[],
): ResetPlan {
  const named = (row: DatasetRow) =>
    packages.find((known) => publishedId(row._id).startsWith(known.idPrefix)) ??
    packages.find((known) => known.baseIri === row.baseIri)

  // Each concept's and scheme's package, by published id: named ones first, then held ones.
  const owners = new Map<string, DemoPackage>()
  const terms = rows.filter(isConceptOrScheme)
  for (const row of terms) {
    const owner = named(row)
    if (owner) owners.set(publishedId(row._id), owner)
  }
  const concepts = new Set(
    terms.filter(({_type}) => _type === 'skosConcept').map(({_id}) => publishedId(_id)),
  )
  for (const row of terms) {
    const owner = owners.get(publishedId(row._id))
    if (!owner) continue
    for (const member of (row.members ?? []).map(publishedId))
      if (concepts.has(member) && !owners.has(member)) owners.set(member, owner)
  }

  const ownerOf = (row: DatasetRow): DemoPackage | undefined => {
    if (isConceptOrScheme(row)) return owners.get(publishedId(row._id))
    if (isRecord(row)) {
      const term = row._id.slice(RECORD_PREFIX.length)
      return owners.get(term) ?? packages.find((known) => term.startsWith(known.idPrefix))
    }
    return packages.find((known) => known.types.some(({name}) => name === row._type))
  }

  const plan: ResetPlan = {content: [], taxonomy: [], unowned: []}
  for (const row of rows) {
    if (isAsset(row)) continue
    const owner = ownerOf(row)
    if (!owner) plan.unowned.push(row)
    else if (owner.name === target.name)
      plan[isConceptOrScheme(row) || isRecord(row) ? 'taxonomy' : 'content'].push(row)
  }
  return plan
}
