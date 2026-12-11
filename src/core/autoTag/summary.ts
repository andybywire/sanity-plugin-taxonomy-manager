/**
 * #### Run Summary
 * The counts a finished scheme run shows (D26, D30): what staging each
 * combination of the choices, existing tags and matches, would do, and what the
 * run says about the scheme. A run selects every combination from the same
 * searches; this reads them.
 *
 * What the run says about the scheme comes from re-evaluating with every
 * field, the defaults. The panel shows it in step 2, above the step 3 choices,
 * so it doesn't change with them.
 *
 * Pure.
 */

import {
  recalibrationAdvice,
  withCalibration,
  type CurrentShares,
  type RecalibrationAdvice,
} from './calibration'
import type {RunOutcome, RunSelection} from './run'
import {
  EXISTING_TAGS,
  MATCHES,
  type ExistingTags,
  type FieldPlan,
  type Matches,
  type SelectionRules,
} from './selection'
import {strengthTier} from './strength'

/** What staging one combination of the choices would do. */
export type StagingCounts = {
  /** Tags the fields would gain. */
  tagsAdded: number
  /** Documents with a field that gains a tag. */
  documentsTagged: number
  /** Documents with a field that gains or loses a tag: the ones staging writes. */
  documentsChanged: number
  /** Existing tags taken off, for a stronger match or a narrower concept. */
  tagsReplaced: number
  /** Fields that gain no tag. */
  fieldsWithoutNewTags: number
  /** Fields left holding no tag at all. */
  fieldsEmpty: number
}

export type RunSummary = {
  /** What staging each combination would do, by existing tags, then matches. */
  counts: Record<ExistingTags, Record<Matches, StagingCounts>>
  /**
   * The tags re-evaluating with every field would add, by strength on the
   * run's own calibration (D6), and `minimum` for a field's minimum tag. Tags
   * kept in place aren't counted, so these add up to that combination's
   * `tagsAdded`.
   */
  tiers: {strong: number; good: number; minimum: number}
  /**
   * Candidates no field picks, re-evaluating with every field, in the scheme's
   * order. The concepts the run skipped aren't among them: they weren't scored.
   */
  conceptsWithoutMatches: string[]
  /** Documents with a field holding its minimum tag, re-evaluating with every field. */
  documentsOnMinimum: string[]
  /**
   * The share of all pairs each held minimum catches now, and whether that
   * says to recalibrate (D37): for the panel's Tag Calibration section.
   */
  recalibration: {shares: CurrentShares; advice: RecalibrationAdvice | null}
}

const fieldsOf = (selection: RunSelection): [string, FieldPlan[]][] =>
  [...selection].map(([doc, fields]) => [doc, [...fields.values()]])

function counts(selection: RunSelection): StagingCounts {
  const total: StagingCounts = {
    tagsAdded: 0,
    documentsTagged: 0,
    documentsChanged: 0,
    tagsReplaced: 0,
    fieldsWithoutNewTags: 0,
    fieldsEmpty: 0,
  }
  for (const [, fields] of fieldsOf(selection)) {
    let added = 0
    let removed = 0
    for (const field of fields) {
      const fieldAdded = field.tags.filter((t) => t.status === 'added').length
      added += fieldAdded
      removed += field.removed.length
      if (fieldAdded === 0) total.fieldsWithoutNewTags += 1
      if (field.tags.length === 0) total.fieldsEmpty += 1
    }
    total.tagsAdded += added
    total.tagsReplaced += removed
    if (added > 0) total.documentsTagged += 1
    if (added + removed > 0) total.documentsChanged += 1
  }
  return total
}

/**
 * #### Summarize Run
 * @param context.candidates - the run's candidate concepts, in the scheme's
 *   order (`RunPlan.candidates`)
 * @param context.rules - the run's rules, before calibration
 */
export function summarizeRun(
  outcome: RunOutcome,
  context: {candidates: readonly string[]; rules: SelectionRules},
): RunSummary {
  const defaults = outcome.selections.reevaluate['every-field']
  const rules = withCalibration(context.rules, outcome.calibration)
  const tiers = {strong: 0, good: 0, minimum: 0}
  const picked = new Set<string>()
  const documentsOnMinimum: string[] = []

  for (const [doc, fields] of fieldsOf(defaults)) {
    let onMinimum = false
    for (const field of fields) {
      for (const tag of field.tags) {
        const {kind} = tag.slot
        if (kind === 'band' || kind === 'minimum') picked.add(tag.concept)
        if (kind === 'minimum') onMinimum = true
        if (tag.status !== 'added') continue
        if (kind === 'minimum') tiers.minimum += 1
        else {
          const tier = strengthTier(tag.score, rules)
          if (tier) tiers[tier] += 1
        }
      }
    }
    if (onMinimum) documentsOnMinimum.push(doc)
  }

  const skipped = new Set(outcome.skipped)
  return {
    counts: Object.fromEntries(
      EXISTING_TAGS.map((existingTags) => [
        existingTags,
        Object.fromEntries(
          MATCHES.map((matches) => [matches, counts(outcome.selections[existingTags][matches])]),
        ),
      ]),
    ) as RunSummary['counts'],
    tiers,
    conceptsWithoutMatches: context.candidates.filter((c) => !picked.has(c) && !skipped.has(c)),
    documentsOnMinimum,
    recalibration: {
      shares: outcome.currentShares,
      advice: recalibrationAdvice(outcome.calibration, outcome.currentShares, context.rules),
    },
  }
}
