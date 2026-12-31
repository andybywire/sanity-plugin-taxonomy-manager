/**
 * #### Configuration
 * What the scheme's Configuration panel says (#308, D97), from Figma's
 * "Configuration": AutoTag's setup as a checklist read from the scheme's
 * status, and the prompt that hands what's left to a coding agent. The wording
 * here is drafted in `notices-and-alerts.md`, which is where it's tuned.
 *
 * Pure.
 */

import {isTaggable} from './fields'
import {QUERY_FIELDS} from './query'
import type {ReadinessReport} from './readiness'
import {CONCEPTS_NOT_PROJECTED, lacking, listed, NO_FIELDS, typesNotProjected} from './runText'
import type {ConceptCounts, FieldStatus} from './status'

/**
 * Done, partly done, still to do, or unknown because the embeddings settings
 * couldn't be read (D2).
 */
export type SetupState = 'done' | 'partial' | 'todo' | 'unknown'

export type SetupKey =
  'embeddings' | 'coverage' | 'fields' | 'definitions' | 'examples' | 'projection'

/** Part of an item's label: plain, explained by a tip on hover, or a link out. */
export type LabelPart = {text: string; tip?: string; href?: string}

/** One line of the checklist. */
export type SetupItem = {key: SetupKey; label: LabelPart[]; state: SetupState}

export type SetupChecklist = {required: SetupItem[]; recommended: SetupItem[]}

/** What the checklist and the prompt read of the scheme's status. */
export type SetupStatus = {
  readiness: ReadinessReport
  concepts: ConceptCounts
  fields: readonly FieldStatus[]
}

/** Sanity's own page: enabling embeddings, and narrowing them with a projection. */
export const EMBEDDINGS_DOCS = 'https://www.sanity.io/docs/content-lake/dataset-embeddings'

/** Why an item's state is unknown. */
export const SETTINGS_UNKNOWN =
  'Couldn’t read the embeddings settings. Your role may not be allowed to read them. AutoTag can still run, but can’t say whether embeddings are ready.'

const COVERAGE =
  'AutoTag can match only what’s embedded. A projection has to name each type AutoTag tags, and skosConcept for the concepts. With no projection, every document is embedded.'
const NO_PROJECTION =
  'Every document is embedded whole, tag fields and all, so matches are weaker. To complete this, add a projection for both the documents and the tags: each tagged type’s content fields, and the concepts’ text fields.'
const NOT_BOTH =
  'To complete this, the projection has to name both the documents and the tags: each tagged type’s content fields, and the concepts’ text fields.'
const NARROWED =
  'The projection names both the documents and the tags, and leaves out the fields AutoTag tags.'
const TURN_ON = 'It’s turned on in a field’s filter: schemeFilter({schemeId, autoTag: true}).'
const NO_CONCEPTS = 'This scheme has no concepts to tag with yet.'
const DEFINITION =
  'A short definition, the kind of thing it is and what sets it apart, improves its matches more than any setting.'
const EXAMPLE = 'A short, typical example improves its matches.'

/** "Themes (Article)" */
const fieldName = (field: FieldStatus) => `${field.fieldTitle} (${field.documentTitle})`

const embedsTags = (field: FieldStatus) => field.warnings.includes('tags-embedded')

/** Definitions or examples: done when every concept that can tag has one, partly when some do. */
function counted(without: number, of: number, what: string, why: string) {
  if (of === 0) return {state: 'todo' as const, tip: `${NO_CONCEPTS} ${why}`}
  if (without === 0) {
    const have = of === 1 ? 'The scheme’s 1 concept has' : `All ${of} concepts have`
    return {
      state: 'done' as const,
      tip: `${have} ${what === 'example' ? 'an' : 'a'} ${what}. ${why}`,
    }
  }
  return {
    state: without < of ? ('partial' as const) : ('todo' as const),
    tip: `${lacking(without, of, what)} ${why}`,
  }
}

/**
 * #### Setup Checklist
 * Figma's required and recommended configuration, each item's state read from
 * the scheme's status, and a tip that explains it whatever its state.
 *
 * - **Embeddings that are updating or in error count as on:** Match says what
 *   to do about each.
 * - **The projection** is partly done when it embeds a field AutoTag tags, or
 *   leaves out a tagged type or the concepts (D97).
 * - **What the embeddings settings decide** is unknown when they can't be read.
 */
export function setupChecklist(status: SetupStatus): SetupChecklist {
  const {problems, warnings, notProjected} = status.readiness
  const unknown = warnings.includes('settings-unknown')
  const off = problems.includes('embeddings-off')
  const leftOut = [
    ...(problems.includes('types-not-projected') ? [typesNotProjected(notProjected)] : []),
    ...(problems.includes('concepts-not-projected') ? [CONCEPTS_NOT_PROJECTED] : []),
  ]
  const taggable = status.fields.filter(isTaggable)
  const embedded = taggable.filter(embedsTags)
  /** An item the embeddings settings decide. */
  const decided = (state: SetupState): SetupState => (unknown ? 'unknown' : off ? 'todo' : state)

  const {canTag, noDefinition, noExample} = status.concepts
  const definitions = counted(noDefinition, canTag, 'definition', DEFINITION)
  const examples = counted(noExample, canTag, 'example', EXAMPLE)
  const noProjection = off || warnings.includes('no-projection')

  return {
    required: [
      {
        key: 'embeddings',
        label: [{text: 'Enable '}, {text: 'dataset embeddings', href: EMBEDDINGS_DOCS}],
        state: decided('done'),
      },
      {
        key: 'coverage',
        label: [
          {text: 'Include '},
          {
            text: 'tagged types and concepts',
            tip: leftOut.length > 0 ? leftOut.join(' ') : COVERAGE,
          },
          {text: ' in the '},
          {text: 'embeddings projection', href: EMBEDDINGS_DOCS},
        ],
        state: decided(leftOut.length > 0 ? 'todo' : 'done'),
      },
      {
        key: 'fields',
        label: [
          {
            text: 'Configure `autoTag`',
            tip:
              taggable.length > 0
                ? `AutoTag is on for ${listed(taggable.map(fieldName))}. ${TURN_ON}`
                : NO_FIELDS,
          },
          {text: ' for at least one reference field'},
        ],
        state: problems.includes('no-fields') ? 'todo' : 'done',
      },
    ],
    recommended: [
      {
        key: 'definitions',
        label: [{text: 'Add '}, {text: 'concept definitions', tip: definitions.tip}],
        state: definitions.state,
      },
      {
        key: 'examples',
        label: [{text: 'Add '}, {text: 'concept examples', tip: examples.tip}],
        state: examples.state,
      },
      {
        key: 'projection',
        label: [
          {text: 'Narrow embeddings projections to focus on '},
          {
            text: 'meaning-rich fields',
            tip: noProjection
              ? NO_PROJECTION
              : embedded.length > 0
                ? `The projection embeds ${listed(embedded.map(fieldName))}, which AutoTag tags, so tagging changes what’s embedded. Take ${embedded.length === 1 ? 'it' : 'them'} out of the projection.`
                : leftOut.length > 0
                  ? NOT_BOTH
                  : NARROWED,
          },
        ],
        state: decided(
          noProjection ? 'todo' : embedded.length + leftOut.length > 0 ? 'partial' : 'done',
        ),
      },
    ],
  }
}

/** #### Setup Summary: what a closed Configuration's icons say, in words, for a screen reader. */
export function setupSummary(items: readonly SetupItem[]): string {
  const count = (state: SetupState) => items.filter((item) => item.state === state).length
  const partial = count('partial')
  return `${count('done')} of ${items.length} done${partial > 0 ? `, ${partial} partly done` : ''}`
}

const REPORTED: Record<SetupState, string> = {
  done: 'Done',
  partial: 'Partly done',
  todo: 'Missing',
  unknown: 'Unknown',
}

const labelText = (item: SetupItem) => item.label.map((part) => part.text).join('')

/** The concepts, with exactly the fields a match reads (`./query`), then each tagged type once. */
function suggestedProjection(fields: readonly FieldStatus[]): string {
  const types = new Map<string, Set<string>>()
  for (const field of fields.filter(isTaggable)) {
    const names = types.get(field.documentType) ?? new Set<string>()
    for (const name of field.autoTag?.contentFields ?? []) names.add(name)
    types.set(field.documentType, names)
  }
  const branches = [
    `_type == "skosConcept" => { ${QUERY_FIELDS.join(', ')} }`,
    ...[...types].map(([type, names]) => `_type == "${type}" => { ${[...names].join(', ')} }`),
  ]
  return `{ ${branches.join(', ')} }`
}

/**
 * #### Configuration Prompt
 * What "Copy AutoTag configuration prompt" copies (D97): the scheme, what the
 * Studio reports of each item, and a step for each one left, for a coding agent
 * working in the Studio's repository. It asks before anything that changes the
 * dataset. A first version, to be fleshed out (#310).
 */
export function configurationPrompt(input: {
  title: string | undefined
  schemeId: string
  status: SetupStatus
}): string {
  const {title, schemeId, status} = input
  const {required, recommended} = setupChecklist(status)
  const state = new Map([...required, ...recommended].map((item) => [item.key, item.state]))
  const left = (key: SetupKey) => state.get(key) !== 'done'
  const {canTag, noDefinition, noExample} = status.concepts
  const embedded = status.fields.filter((field) => isTaggable(field) && embedsTags(field))
  const report = (items: readonly SetupItem[]) =>
    items.map((item) => `- ${REPORTED[item.state]}: ${labelText(item)}`)

  const steps: string[] = []
  if (left('fields')) {
    steps.push(
      `Turn AutoTag on for at least one reference field that takes this scheme’s concepts, in its filter: \`schemeFilter({schemeId: '${schemeId}', autoTag: true})\`. If a document’s main text isn’t in \`title\` and \`body\`, name its fields: \`autoTag: {contentFields: ['summary', 'content']}\`. Ask me which fields to use.`,
    )
  }
  if (left('embeddings') || left('coverage') || left('projection')) {
    steps.push(
      [
        `${
          state.get('embeddings') === 'unknown'
            ? 'The Studio couldn’t read the dataset’s embeddings settings, so check them first, with `sanity datasets embeddings status <dataset>`. If embeddings are on, with a projection that covers what’s below, leave them as they are. Otherwise, set'
            : 'Set'
        } the dataset’s embeddings projection, so each document is embedded by its meaning-rich text. It has to name the concepts and every document type AutoTag tags. Start from this, checking each field name against the schema:`,
        '',
        '   ```bash',
        `   sanity datasets embeddings enable <dataset> --projection '${suggestedProjection(status.fields)}' --wait`,
        '   ```',
        '',
        '   This turns embeddings on if they’re off, and replaces any projection already there, so read that first (`sanity datasets embeddings status <dataset>`) and keep the other types it names. It needs Sanity CLI 6.2.0 or later. Put each type’s most telling fields first, and leave out the fields AutoTag tags.',
        ...(embedded.length > 0
          ? [
              '',
              `   Take these tag fields out of the projection: ${embedded.map((field) => `\`${field.field}\` on \`${field.documentType}\``).join(', ')}.`,
            ]
          : []),
      ].join('\n'),
    )
  }
  if (left('definitions') && canTag > 0) {
    steps.push(
      `${lacking(noDefinition, canTag, 'definition')} Draft one for each, in the \`definition\` field of its \`skosConcept\` document: the kind of thing it is, and what sets it apart from the scheme’s similar concepts. This helps AutoTag choose between concepts that could all fit a document. Show me the drafts before you save them.`,
    )
  }
  if (left('examples') && canTag > 0) {
    steps.push(
      `${lacking(noExample, canTag, 'example')} Draft one for each, in the \`example\` field: a few sentences that could have come from a document about the concept, which is how AutoTag finds content like it. Name the subject, and use the words those documents use, synonyms included. Don’t explain the concept, since the definition does that. Write about what only this concept has, and leave out details any of my documents might mention. Read a few of the documents to be tagged first, but don’t copy their sentences. Show me the drafts before you save them.`,
    )
  }

  return [
    `Help me configure AutoTag for the ${title ? `“${title}” ` : ''}concept scheme (schemeId "${schemeId}") in this Sanity Studio.`,
    '',
    'AutoTag is part of sanity-plugin-taxonomy-manager. It tags documents with a scheme’s concepts, matching them with the dataset’s embeddings.',
    '',
    'Required configuration, as the Studio reports it:',
    ...report(required),
    '',
    'Recommended configuration:',
    ...report(recommended),
    '',
    ...(steps.length > 0
      ? ['What’s left to do:', '', ...steps.map((step, i) => `${i + 1}. ${step}`)]
      : [
          'Everything is set up. Check it against the schema, and tell me if anything looks wrong.',
        ]),
    '',
    'Ask me before you run a command that changes the dataset or its embeddings, or edit any document. Semantic searches are billed, so don’t run any to test this.',
    '',
    `Sanity’s documentation on dataset embeddings: ${EMBEDDINGS_DOCS}`,
  ].join('\n')
}
