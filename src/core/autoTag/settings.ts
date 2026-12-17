/**
 * #### Selection Settings
 * The panel's Matching Behavior controls (D46 in `session-1-decisions.md`), as
 * selection takes them: existing tags, the matches option, and a min and max
 * tag count per field, with the strong and good thresholds they apply.
 *
 * A field fills with strong matches first, then good ones while it's under the
 * max, then, under `every-field` alone, next best ones up to the min. The
 * counts are totals per field, counting the tags already there (D41).
 *
 * {@link settingsRules} turns them into the rules and options `planField`
 * takes, so selection itself doesn't change: the strong band first, then the
 * good band, each with the max's slots, and the max capping the field's total
 * (#260). A run selects on demand from them (`selectRun` in `./run`), each
 * time a control changes.
 *
 * **The thresholds are kept apart from the settings.** The settings are what
 * the user chooses; the thresholds are worked out, and held (D12). Until
 * precision levels set them (D41, D46), they come from the held calibration
 * ({@link calibratedThresholds}).
 *
 * Pure.
 */

import type {Calibration} from './calibration'
import {selectRun, type RunOutcome, type RunSelection} from './run'
import type {ExistingTags, Matches, SelectionOptions, SelectionRules} from './selection'

/** The strong and good thresholds, on the anchored scale. */
export type Thresholds = {strong: number; good: number}

/** What the panel's controls set, besides the precision level (D46). */
export type SelectionSettings = {
  existingTags: ExistingTags
  /** `strong`, `strong-and-good` or `every-field`: the panel's Best, Best and good, and All matches. */
  matches: Matches
  /** How many tags a field gets at least, under `every-field` alone. */
  min: number
  /** The most tags a field takes in all, below its own limit. */
  max: number
}

/** D46's defaults, which "Reset to default" restores: re-evaluate, all matches, min 1, max 4. */
export const DEFAULT_SELECTION_SETTINGS: Readonly<SelectionSettings> = Object.freeze({
  existingTags: 'reevaluate',
  matches: 'every-field',
  min: 1,
  max: 4,
})

/**
 * #### Calibrated Thresholds
 * A held calibration's thresholds: strong is its highest minimum, good its
 * lowest, whatever order the bands came in, as `strengthTier` reads them.
 *
 * @throws Error when the calibration has no minimums
 */
export function calibratedThresholds(calibration: Pick<Calibration, 'mins'>): Thresholds {
  if (calibration.mins.length === 0) {
    throw new Error('[autoTag] a calibration with no minimums gives no thresholds')
  }
  return {strong: Math.max(...calibration.mins), good: Math.min(...calibration.mins)}
}

/**
 * #### Settings Rules
 * The rules and options a selection under `settings` takes: `base`'s, with
 * the strong band first, then the good band, each holding the max's slots and
 * carrying the base's target share for its tier, and the min and max as the
 * minimum and max. Problems, such as a min above the max, are left for the
 * rules' own check (`selectionRulesProblems`), which selection runs.
 *
 * @param base - the scheme's rules: its specificity, top concepts and
 *   shortlist size are kept
 * @throws RangeError when the good threshold is above the strong one
 */
export function settingsRules(
  base: Readonly<SelectionRules>,
  thresholds: Thresholds,
  settings: Readonly<SelectionSettings>,
): {rules: SelectionRules; options: SelectionOptions} {
  if (!(thresholds.good <= thresholds.strong)) {
    throw new RangeError(
      `[autoTag] a good threshold of ${thresholds.good} is above the strong one, ${thresholds.strong}`,
    )
  }
  // Calibration set each band's minimum from its share, so the smallest share is the strong one's.
  const shares = base.bands.map((band) => band.share)
  const rules: SelectionRules = {
    ...base,
    bands: [
      {count: settings.max, min: thresholds.strong, share: Math.min(...shares)},
      {count: settings.max, min: thresholds.good, share: Math.max(...shares)},
    ],
    minimum: settings.min,
    max: settings.max,
  }
  return {rules, options: {existingTags: settings.existingTags, matches: settings.matches}}
}

/**
 * #### Select With Settings
 * A run's selection under the panel's settings: {@link settingsRules}, then
 * `selectRun`. The panel's counts and staging both select through it, so what
 * is staged is what the panel showed.
 *
 * @param base - the run's rules: the project's, with the scheme's overrides
 * @throws Error when the rules the settings give have problems, such as a min
 *   above the max
 */
export function selectWithSettings(
  outcome: Pick<RunOutcome, 'fields' | 'context'>,
  base: Readonly<SelectionRules>,
  thresholds: Thresholds,
  settings: Readonly<SelectionSettings>,
): RunSelection {
  const {rules, options} = settingsRules(base, thresholds, settings)
  return selectRun(outcome, rules, options)
}
