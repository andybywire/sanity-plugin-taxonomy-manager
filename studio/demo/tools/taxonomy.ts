import type {DemoScheme} from '../registry.ts'
import {parseTable} from './csv.ts'
import type {Text} from './phrases.ts'

/**
 * A taxonomy file's columns. `id` and `broader` are short ids, the part after the package's
 * prefix. `altLabel` and `broader` take several values, split at `|`.
 */
export const COLUMNS = [
  'id',
  'conceptId',
  'prefLabel',
  'altLabel',
  'broader',
  'definition',
  'scopeNote',
  'example',
] as const

/** The Taxonomy tool's tree stops here (`MAX_TREE_DEPTH` in `src/core/queries.ts`). */
const MAX_LEVELS = 6
/** What AutoTag matches on, past about this, isn't read. Scope notes don't count (#315). */
const MAX_TEXT = 2500

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const IDENTIFIER = /^[0-9A-Za-z]{6}$/
/** What a spreadsheet would read as a number, and save back as another: `123456`, `12E456`. */
const NUMBER = /^\d+(?:e\d+)?$/i

const reference = (id: string, key: string) => ({_key: key, _ref: id, _type: 'reference'})
const several = (cell: string) =>
  cell
    .split('|')
    .map((value) => value.trim())
    .filter(Boolean)

export type TaxonomySource = {
  /** The file, for messages. */
  where: string
  csv: string
  scheme: DemoScheme
  description: string
  baseIri: string
  idPrefix: string
  /** Edge cases: the concepts meant to have only a label, by `prefLabel`. */
  labelOnly: readonly string[]
}

// Built for an import file, so the shape is checked by the tests, not by a type.
type ImportDocument = {_id: string; _type: string; [field: string]: any}

export type Taxonomy = {
  documents: ImportDocument[]
  labels: string[]
  /** The concepts AutoTag can tag with: all but the top concepts that have narrower ones. */
  candidates: string[]
  texts: Text[]
  problems: string[]
}

/** #### Build Taxonomy: a scheme and its concepts from one CSV file, and what's wrong with it. */
export function buildTaxonomy(source: TaxonomySource): Taxonomy {
  const {where, scheme, idPrefix, baseIri} = source
  const {rows, problems: found} = parseTable(source.csv, COLUMNS)
  const problems = found.map((problem) => `${where}: ${problem}`)

  const concepts = rows.map(({line, cells}) => ({
    ...cells,
    at: `${where} row ${line}`,
    broader: several(cells.broader),
    altLabel: several(cells.altLabel),
  }))
  const byId = new Map(concepts.map((concept) => [concept.id, concept]))

  const unique = (name: string, value: string, seen: Set<string>, at: string) => {
    if (seen.has(value)) problems.push(`${at}: duplicate ${name} "${value}"`)
    seen.add(value)
  }
  const ids = new Set<string>()
  const labels = new Set<string>()
  const identifiers = new Set([scheme.schemeId])
  for (const concept of concepts) {
    const {at, id, conceptId, prefLabel, definition, example} = concept
    if (!SLUG.test(id)) problems.push(`${at}: id "${id}" must be lowercase words and hyphens`)
    if (!IDENTIFIER.test(conceptId)) problems.push(`${at}: conceptId isn't 6 letters or digits`)
    if (NUMBER.test(conceptId))
      problems.push(`${at}: a spreadsheet would read conceptId ${conceptId} as a number`)
    if (!prefLabel) problems.push(`${at}: no prefLabel`)
    unique('id', id, ids, at)
    unique('conceptId', conceptId, identifiers, at)
    unique('label', prefLabel.toLowerCase(), labels, at)
    for (const broader of concept.broader)
      if (!byId.has(broader)) problems.push(`${at}: unknown broader "${broader}"`)
    if (source.labelOnly.includes(prefLabel)) {
      if (definition || example) problems.push(`${at}: "${prefLabel}" is listed as label-only`)
    } else {
      if (!definition) problems.push(`${at}: "${prefLabel}" has no definition`)
      if (!example) problems.push(`${at}: "${prefLabel}" has no example`)
    }
    if ([prefLabel, definition, example].join(' ').length > MAX_TEXT)
      problems.push(`${at}: "${prefLabel}" has more than about 2,500 characters of text`)
  }
  for (const label of source.labelOnly)
    if (!concepts.some(({prefLabel}) => prefLabel === label))
      problems.push(`${where}: no concept "${label}", listed as label-only`)

  // The longest way down to each concept. A chain that loops would hang the plugin's tree.
  const levels = new Map<string, number>()
  const levelOf = (id: string, path: string[]): number => {
    const known = levels.get(id)
    if (known !== undefined) return known
    if (path.includes(id)) {
      problems.push(`${where}: a broader chain loops: ${[...path, id].join(' → ')}`)
      return 1
    }
    const parents = (byId.get(id)?.broader ?? []).filter((parent) => byId.has(parent))
    const level = 1 + Math.max(0, ...parents.map((parent) => levelOf(parent, [...path, id])))
    levels.set(id, level)
    return level
  }
  for (const {id, at, prefLabel} of concepts) {
    const level = levelOf(id, [])
    if (level > MAX_LEVELS)
      problems.push(`${at}: "${prefLabel}" is at level ${level}, past the limit of ${MAX_LEVELS}`)
  }

  const isTop = (concept: (typeof concepts)[number]) => concept.broader.length === 0
  const parents = new Set(concepts.flatMap(({broader}) => broader))
  const member = ({id, conceptId}: (typeof concepts)[number]) => reference(idPrefix + id, conceptId)

  const schemeDocument: ImportDocument = {
    _id: scheme.id,
    _type: 'skosConceptScheme',
    title: scheme.title,
    description: source.description,
    schemeId: scheme.schemeId,
    baseIri,
    topConcepts: concepts.filter(isTop).map(member),
    concepts: concepts.filter((concept) => !isTop(concept)).map(member),
  }
  const conceptDocuments = concepts.map((concept): ImportDocument => ({
    _id: idPrefix + concept.id,
    _type: 'skosConcept',
    prefLabel: concept.prefLabel,
    ...(concept.altLabel.length > 0 ? {altLabel: concept.altLabel} : {}),
    ...(concept.definition ? {definition: concept.definition} : {}),
    ...(concept.scopeNote ? {scopeNote: concept.scopeNote} : {}),
    ...(concept.example ? {example: concept.example} : {}),
    conceptId: concept.conceptId,
    baseIri,
    // The plugin's own concept template starts both arrays empty, and its queries rely on it.
    broader: concept.broader.map((id) => reference(idPrefix + id, byId.get(id)?.conceptId ?? id)),
    related: [],
  }))

  return {
    documents: [schemeDocument, ...conceptDocuments],
    labels: concepts.map(({prefLabel}) => prefLabel),
    candidates: concepts
      .filter((concept) => !isTop(concept) || !parents.has(concept.id))
      .map(({prefLabel}) => prefLabel),
    texts: concepts.map(({prefLabel, definition, example}) => ({
      id: `concept "${prefLabel}"`,
      paragraphs: [definition, example].filter(Boolean),
      concept: true,
    })),
    problems,
  }
}
