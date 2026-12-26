import {branchMembers} from '../../../src/core/autoTag/branch'
import {
  DEFAULT_AUTO_TAG_RULES,
  DEFAULT_SEARCH_CAP,
  mergeRules,
} from '../../../src/core/autoTag/config'
import {
  heldFloors,
  heldMatching,
  heldModelShift,
  type ConceptRecord,
  type SchemeRecord,
} from '../../../src/core/autoTag/records'
import {
  planRun,
  storedOutcome,
  type RunConcept,
  type RunDocument,
  type RunInput,
  type RunOutcome,
  type RunSelection,
} from '../../../src/core/autoTag/run'
import type {RunFieldSpec} from '../../../src/core/autoTag/runQueries'
import {
  DEFAULT_SELECTION_SETTINGS,
  selectWithSettings,
  thresholdsFor,
  type SelectionSettings,
  type Thresholds,
} from '../../../src/core/autoTag/settings'
import type {DemoScheme} from '../registry.ts'

/** One scheme's run, as `demo` holds it: everything its tags can be worked out from. */
export type StoredRun = {
  scheme: DemoScheme
  /** The fields AutoTag tags from the scheme, as the plugin reads them from the schema. */
  specs: RunFieldSpec[]
  concepts: RunConcept[]
  /** The documents, with the tags they hold now: a draft's over its published version's. */
  documents: RunDocument[]
  records: ConceptRecord[]
  schemeRecord: SchemeRecord
}

/** One tag, and what let it in: strong, good, or only the minimum's best of the rest. */
export type Tier = 'strong' | 'good' | 'minimum'
export type GivenTag = {concept: string; score: number; tier: Tier}

export type WorkedOut = {
  settings: SelectionSettings
  thresholds: Thresholds
  outcome: RunOutcome
  selection: RunSelection
}

const inputOf = ({scheme, concepts, documents, records, schemeRecord}: StoredRun): RunInput => ({
  scheme: scheme.id,
  concepts,
  // As they were before the run: every field empty.
  documents: documents.map((document) => ({
    ...document,
    fields: document.fields.map((field) => ({...field, existing: []})),
  })),
  records,
  calibration: schemeRecord.calibration,
  floors: heldFloors(schemeRecord),
  held: heldMatching(schemeRecord),
  modelShift: heldModelShift(schemeRecord),
  rules: mergeRules(DEFAULT_AUTO_TAG_RULES, schemeRecord.rules),
  recalibrate: false,
  cap: DEFAULT_SEARCH_CAP,
})

/**
 * #### What's Missing
 * Why a run's tags can't be worked out from what's stored, or `null` when they can. An edit since
 * the run, to a concept or a document, leaves it with scores of text that's gone.
 */
export function whatsMissing(run: StoredRun): string | null {
  if (!run.schemeRecord?.calibration) return `${run.scheme.title} has never been run`
  // Not the plan's stale lists: a refresh that costs as much as a full pass names every concept.
  const {concepts, documents} = planRun(inputOf(run)).changes
  const newConcepts = [...concepts.added, ...concepts.edited]
  const newDocuments = [...documents.added, ...documents.edited].map(({id}) => id)
  if (newConcepts.length === 0 && newDocuments.length === 0) return null
  return (
    `${run.scheme.title}: ${newConcepts.length} concepts and ${newDocuments.length} documents ` +
    `have no score of their text as it is now, such as ${[...newConcepts, ...newDocuments][0]}`
  )
}

/**
 * #### Work Out Tags
 * The tags a run gives every field, from its stored scores: what the panel would stage for documents
 * with no tags yet. The plugin does all of it, with the calls its own panel makes, so there's no
 * second version of AutoTag's rules here to disagree with it.
 *
 * @param settings - the panel's defaults, unless given
 */
export function workOutTags(
  run: StoredRun,
  settings: SelectionSettings = DEFAULT_SELECTION_SETTINGS,
): WorkedOut {
  const input = inputOf(run)
  const outcome = storedOutcome({...input, now: new Date(0).toISOString()})
  if (!outcome) throw new Error(`${run.scheme.title} has never been run`)
  const thresholds = thresholdsFor(outcome, settings.precision)
  const selection = selectWithSettings(outcome, input.rules, thresholds, settings)
  return {settings, thresholds, outcome, selection}
}

/** #### Given Tags: one field's tags from a run's selection, best first. */
export function givenTags(
  {selection}: Pick<WorkedOut, 'selection'>,
  document: string,
  field: string,
): GivenTag[] {
  return (selection.get(document)?.get(field)?.tags ?? []).map(({concept, score, slot}) => ({
    concept,
    score: score ?? 0,
    // The strong band is offered first (`settingsRules`).
    tier: slot.kind !== 'band' ? 'minimum' : slot.band === 1 ? 'strong' : 'good',
  }))
}

/** #### Field Offers: the concepts a field takes, by id, when it's filtered to a branch. */
export const fieldOffers = (run: StoredRun, {branchId}: RunFieldSpec): Set<string> | undefined =>
  branchId ? branchMembers(run.concepts, branchId) : undefined

/**
 * #### Staged Settings
 * The settings a scheme was staged under, so its documents' tags can be checked against its scores
 * whatever the panel's defaults have become since; the defaults for a run never staged.
 */
export const stagedSettings = ({schemeRecord}: StoredRun): SelectionSettings =>
  heldMatching(schemeRecord)?.settings ?? DEFAULT_SELECTION_SETTINGS

export type Disagreement = {document: string; field: string; holds: string[]; workedOut: string[]}

/**
 * #### Disagreements
 * The fields whose tags aren't the ones worked out, whatever their order. `held` is how many tags
 * the documents hold: none at all says the run was never staged, so there's nothing to check.
 */
export function disagreements(
  run: StoredRun,
  out: Pick<WorkedOut, 'selection'>,
): {held: number; fields: Disagreement[]} {
  let held = 0
  const fields: Disagreement[] = []
  for (const document of run.documents) {
    for (const {field, existing} of document.fields) {
      held += existing.length
      const workedOut = givenTags(out, document.id, field).map(({concept}) => concept)
      if (existing.length !== workedOut.length || !workedOut.every((c) => existing.includes(c)))
        fields.push({document: document.id, field, holds: [...existing], workedOut})
    }
  }
  return {held, fields}
}
