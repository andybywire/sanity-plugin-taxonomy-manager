/**
 * #### Run Summary
 * The counts a finished scheme run shows (D26, D30): what staging one
 * selection from it would do, and what the run says about the scheme. A run
 * selects on demand, under whatever the panel's controls set (#260); this
 * reads one selection.
 *
 * Pure.
 */

import {recalibrationAdvice, type CurrentShares, type RecalibrationAdvice} from './calibration'
import type {RunOutcome, RunSelection} from './run'
import type {FieldPlan, SelectionRules} from './selection'
import {strengthTier} from './strength'

/** What staging one selection would do. */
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
  /** What staging the selection would do. */
  counts: StagingCounts
  /**
   * The tags the selection adds, by strength under the thresholds it was made
   * with (D6), and `minimum` for a field's minimum tag. Tags kept in place
   * aren't counted, so these add up to `counts.tagsAdded`.
   */
  tiers: {strong: number; good: number; minimum: number}
  /**
   * Candidates no field picks in the selection, in the scheme's order. The
   * concepts the run skipped aren't among them: they weren't scored.
   */
  conceptsWithoutMatches: string[]
  /** Documents with a field holding its minimum tag. */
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
 * @param selection - one selection from the run (`selectRun`)
 * @param context.candidates - the run's candidate concepts, in the scheme's
 *   order (`RunPlan.candidates`)
 * @param context.rules - the run's rules, before calibration: their bands'
 *   target shares drive the recalibration advice
 * @param context.selectedWith - the rules the selection was made with, whose
 *   bands' minimums set the tiers
 */
export function summarizeRun(
  outcome: RunOutcome,
  selection: RunSelection,
  context: {candidates: readonly string[]; rules: SelectionRules; selectedWith: SelectionRules},
): RunSummary {
  const tiers = {strong: 0, good: 0, minimum: 0}
  const picked = new Set<string>()
  const documentsOnMinimum: string[] = []

  for (const [doc, fields] of fieldsOf(selection)) {
    let onMinimum = false
    for (const field of fields) {
      for (const tag of field.tags) {
        const {kind} = tag.slot
        if (kind === 'band' || kind === 'minimum') picked.add(tag.concept)
        if (kind === 'minimum') onMinimum = true
        if (tag.status !== 'added') continue
        if (kind === 'minimum') tiers.minimum += 1
        else {
          const tier = strengthTier(tag.score, context.selectedWith)
          if (tier) tiers[tier] += 1
        }
      }
    }
    if (onMinimum) documentsOnMinimum.push(doc)
  }

  const skipped = new Set(outcome.skipped)
  return {
    counts: counts(selection),
    tiers,
    conceptsWithoutMatches: context.candidates.filter((c) => !picked.has(c) && !skipped.has(c)),
    documentsOnMinimum,
    recalibration: {
      shares: outcome.currentShares,
      advice: recalibrationAdvice(outcome.calibration, outcome.currentShares, context.rules),
    },
  }
}
