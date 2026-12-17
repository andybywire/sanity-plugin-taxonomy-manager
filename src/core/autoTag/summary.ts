/**
 * #### Run Summary
 * What a finished scheme run says about the scheme (D30, D37), from one
 * selection: the concepts no field picks, the documents left on a minimum
 * tag, and whether to recalibrate. What staging a selection would do, the
 * panel's counts, is the overview's (`./overview`, #262).
 *
 * Pure.
 */

import {recalibrationAdvice, type CurrentShares, type RecalibrationAdvice} from './calibration'
import type {RunOutcome, RunSelection} from './run'
import type {SelectionRules} from './selection'

export type RunSummary = {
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

/**
 * #### Summarize Run
 * @param selection - one selection from the run (`selectRun`)
 * @param context.candidates - the run's candidate concepts, in the scheme's
 *   order (`RunPlan.candidates`)
 * @param context.rules - the run's rules, before calibration: their bands'
 *   target shares drive the recalibration advice
 */
export function summarizeRun(
  outcome: RunOutcome,
  selection: RunSelection,
  context: {candidates: readonly string[]; rules: SelectionRules},
): RunSummary {
  const picked = new Set<string>()
  const documentsOnMinimum: string[] = []

  for (const [doc, fields] of selection) {
    let onMinimum = false
    for (const field of fields.values()) {
      for (const tag of field.tags) {
        const {kind} = tag.slot
        if (kind === 'band' || kind === 'minimum') picked.add(tag.concept)
        if (kind === 'minimum') onMinimum = true
      }
    }
    if (onMinimum) documentsOnMinimum.push(doc)
  }

  const skipped = new Set(outcome.skipped)
  return {
    conceptsWithoutMatches: context.candidates.filter((c) => !picked.has(c) && !skipped.has(c)),
    documentsOnMinimum,
    recalibration: {
      shares: outcome.currentShares,
      advice: recalibrationAdvice(outcome.calibration, outcome.currentShares, context.rules),
    },
  }
}
