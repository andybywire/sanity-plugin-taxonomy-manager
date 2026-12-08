/**
 * #### Run Summary
 * The counts a finished scheme run shows (D26): what applying strong matches,
 * or all matches, would do, and what the run says about the scheme. A run is
 * assembled once per matches option from the same searches; this reads the
 * two outcomes.
 *
 * Pure.
 */

import {withCalibration} from './calibration'
import type {RunOutcome} from './run'
import type {FieldPlan, SelectionRules} from './selection'
import {strengthTier} from './strength'

/** What applying one matches option would do. */
export type MatchesCounts = {
  /** Tags the fields would gain. */
  tagsAdded: number
  /** Documents with a field that gains or loses a tag. */
  documentsChanged: number
  /** Existing tags taken off, for a stronger match or a narrower concept. */
  tagsReplaced: number
}

export type RunSummary = {
  strong: MatchesCounts
  all: MatchesCounts
  /**
   * The tags applying all matches would add, by strength on the run's own
   * calibration (D6), and `minimum` for a field's minimum tag. Tags kept in
   * place aren't counted, so these add up to `all.tagsAdded`.
   */
  tiers: {strong: number; good: number; minimum: number}
  /**
   * Candidates no field picks under all matches, in the scheme's order. The
   * concepts the run skipped aren't among them: they weren't scored.
   */
  conceptsWithoutMatches: string[]
  /** Documents with a field holding its minimum tag under all matches. */
  documentsOnMinimum: string[]
}

const fieldsOf = (outcome: RunOutcome): [string, FieldPlan[]][] =>
  [...outcome.plans].map(([doc, fields]) => [doc, [...fields.values()]])

function counts(outcome: RunOutcome): MatchesCounts {
  let tagsAdded = 0
  let tagsReplaced = 0
  let documentsChanged = 0
  for (const [, fields] of fieldsOf(outcome)) {
    const added = fields.reduce((n, f) => n + f.tags.filter((t) => t.status === 'added').length, 0)
    const removed = fields.reduce((n, f) => n + f.removed.length, 0)
    tagsAdded += added
    tagsReplaced += removed
    if (added + removed > 0) documentsChanged += 1
  }
  return {tagsAdded, documentsChanged, tagsReplaced}
}

/**
 * #### Summarize Run
 * @param context.candidates - the run's candidate concepts, in the scheme's
 *   order (`RunPlan.candidates`)
 * @param context.rules - the run's rules, before calibration
 */
export function summarizeRun(
  outcomes: {strong: RunOutcome; all: RunOutcome},
  context: {candidates: readonly string[]; rules: SelectionRules},
): RunSummary {
  const {all} = outcomes
  const rules = withCalibration(context.rules, all.calibration)
  const tiers = {strong: 0, good: 0, minimum: 0}
  const picked = new Set<string>()
  const documentsOnMinimum: string[] = []

  for (const [doc, fields] of fieldsOf(all)) {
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

  const skipped = new Set(all.skipped)
  return {
    strong: counts(outcomes.strong),
    all: counts(all),
    tiers,
    conceptsWithoutMatches: context.candidates.filter((c) => !picked.has(c) && !skipped.has(c)),
    documentsOnMinimum,
  }
}
