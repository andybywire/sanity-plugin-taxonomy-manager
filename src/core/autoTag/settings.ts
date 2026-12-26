/**
 * #### Selection Settings
 * The panel's Matching Behavior controls (D46 in `session-1-decisions.md`), as
 * selection takes them: the precision level, existing tags, the matches
 * option, and a min and max tag count per field, with the strong and good
 * thresholds they apply.
 *
 * A field fills with strong matches first, then good ones while it's under the
 * max, unless it takes strong ones alone, then next best ones up to the min
 * (#318, D110). The counts are totals per field, counting the tags already
 * there (D41).
 *
 * {@link settingsRules} turns them into the rules and options `planField`
 * takes, so selection itself doesn't change: the strong band first, then the
 * good band, each with the max's slots, and the max capping the field's total
 * (#260). A run selects on demand from them (`selectRun` in `./run`), each
 * time a control changes.
 *
 * **The thresholds are kept apart from the settings.** The settings are what
 * the user chooses; the thresholds are worked out from the precision level
 * ({@link levelThresholds}, #264), and held (D12).
 *
 * **A precision level sets the share of documents that land a strong match**
 * (D41): strong is the best match that share of documents reach, and good is
 * 85% of strong (D46). Each is kept from falling below a floor, a score enough
 * of all concept–document pairs reach that it's out of chance territory: the
 * floors a full pass measured (#266). Where none have been measured, the held
 * calibration's minimums serve as them ({@link calibratedThresholds}): shares
 * of all pairs too, at the floors' 20% and 8% for a calibration made since
 * #268, and 15% and 5% before, so a little stricter.
 *
 * Pure.
 */

import type {Calibration} from './calibration'
import {selectRun, type RunOutcome, type RunSelection} from './run'
import type {
  AutoTagRules,
  ExistingTags,
  Matches,
  SelectionOptions,
  SelectionRules,
} from './selection'

/** The strong and good thresholds, on the anchored scale. */
export type Thresholds = {strong: number; good: number}

/**
 * How precisely concepts must match to count as strong (D41, D46): from
 * `rigorous`, where only the closest matches do, to `permissive`.
 */
export type Precision = 'rigorous' | 'strict' | 'acceptable' | 'permissive'

/** Every precision level, in the panel's order. */
export const PRECISIONS: readonly Precision[] = Object.freeze([
  'rigorous',
  'strict',
  'acceptable',
  'permissive',
])

/** The share of documents each level lets land a strong match. */
export const PRECISION_SHARES: Readonly<Record<Precision, number>> = Object.freeze({
  rigorous: 1 / 2,
  strict: 2 / 3,
  acceptable: 4 / 5,
  permissive: 9 / 10,
})

/**
 * Good matches start at this share of the strong threshold (D46). Andy found
 * D41's rule, good from each document's third-best match, arbitrary; 85% gave
 * a good band of about 0.07 at every level on the dev corpus.
 */
export const GOOD_OF_STRONG = 0.85

/** What the panel's controls set (D46). */
export type SelectionSettings = {
  precision: Precision
  existingTags: ExistingTags
  /** `strong` or `strong-and-good`, as the panel offers them; `every-field` where saved before D112. */
  matches: Matches
  /** How many tags a field gets at least, from its next best matches if need be (D110). */
  min: number
  /** The most tags a field takes in all, below its own limit. */
  max: number
}

/**
 * The most the panel's max tag count goes to (#288): D46 left 6 or 8 open, and
 * Andy chose 8. The engine takes up to `RETAINED_PER_DOCUMENT`, 12.
 */
export const MAX_TAG_COUNT = 8

/**
 * #### Panel Settings
 * Settings as the panel's controls can hold them (#288): the max between 1 and
 * {@link MAX_TAG_COUNT}, the min between 0 and the max. Held settings from
 * before the cap are brought within it. All matches reads as strong and good,
 * which selects the same tags: the panel stopped offering it (#318, D112).
 */
export function panelSettings(settings: Readonly<SelectionSettings>): SelectionSettings {
  const max = Math.min(MAX_TAG_COUNT, Math.max(1, Math.round(settings.max)))
  const min = Math.min(max, Math.max(0, Math.round(settings.min)))
  const matches = settings.matches === 'every-field' ? 'strong-and-good' : settings.matches
  return {...settings, matches, max, min}
}

/**
 * The defaults, which "Reset to default" restores: Strict, re-evaluate, strong
 * matches, min 1, max 4. A scheme with no settings saved opens on them. Strong
 * matches since D110 (#318), where D46 had all matches: on six demo packages it
 * raised precision in each, by 3 to 18 points, and lowered recall by 3 to 12.
 * Settings saved before then stay as they were (`heldMatching` in `./records`).
 */
export const DEFAULT_SELECTION_SETTINGS: Readonly<SelectionSettings> = Object.freeze({
  precision: 'strict',
  existingTags: 'reevaluate',
  matches: 'strong',
  min: 1,
  max: 4,
})

/** Whether every setting is the default: Reset to default has nothing to do (#308, D97). */
export function isDefaultSettings(settings: Readonly<SelectionSettings>): boolean {
  const {precision, existingTags, matches, min, max} = DEFAULT_SELECTION_SETTINGS
  return (
    settings.precision === precision &&
    settings.existingTags === existingTags &&
    settings.matches === matches &&
    settings.min === min &&
    settings.max === max
  )
}

/**
 * #### Level Thresholds
 * The strong and good thresholds a precision level gives (#264, D41, D46).
 * Strong is the best match that the level's share of documents reach, and
 * never below the strong floor; good is 85% of strong, and never below the
 * good floor. Unrounded: the panel names levels, not numbers.
 *
 * @param best - each document's best match on the anchored scale, over every
 *   document the run covered, never only those chosen for staging, which
 *   would skew it (`RunOutcome.best`)
 * @param floors - the lowest each may be; with no documents, the thresholds
 *   themselves
 * @throws RangeError when the good floor is above the strong one
 */
export function levelThresholds(
  best: Iterable<number>,
  precision: Precision,
  floors: Thresholds,
): Thresholds {
  if (!(floors.good <= floors.strong)) {
    throw new RangeError(
      `[autoTag] a good floor of ${floors.good} is above the strong one, ${floors.strong}`,
    )
  }
  const ranked = [...best].sort((a, b) => b - a)
  if (ranked.length === 0) return {...floors}
  // The guard keeps a share that lands on a whole count, such as half of six, from rounding up past it.
  const rank = Math.max(1, Math.ceil(PRECISION_SHARES[precision] * ranked.length - 1e-9))
  const strong = Math.max(ranked[rank - 1], floors.strong)
  return {strong, good: Math.max(strong * GOOD_OF_STRONG, floors.good)}
}

/**
 * #### Calibrated Thresholds
 * A held calibration's thresholds: strong is its highest minimum, good its
 * lowest, whatever order the bands came in, as `strengthTier` reads them.
 * They serve as the floors until floors are measured and held (#264).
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
 * the strong band first, then the good band, each holding the max's slots,
 * and the min and max as the minimum and max. Problems, such as a min above the max, are left for the
 * rules' own check (`selectionRulesProblems`), which selection runs.
 *
 * @param base - the scheme's rules: its specificity, top concepts and
 *   shortlist size are kept
 * @throws RangeError when the good threshold is above the strong one
 */
export function settingsRules(
  base: Readonly<AutoTagRules>,
  thresholds: Thresholds,
  settings: Readonly<SelectionSettings>,
): {rules: SelectionRules; options: SelectionOptions} {
  if (!(thresholds.good <= thresholds.strong)) {
    throw new RangeError(
      `[autoTag] a good threshold of ${thresholds.good} is above the strong one, ${thresholds.strong}`,
    )
  }
  const rules: SelectionRules = {
    specificity: base.specificity,
    topConcepts: base.topConcepts,
    shortlistSize: base.shortlistSize,
    bands: [
      {count: settings.max, min: thresholds.strong},
      {count: settings.max, min: thresholds.good},
    ],
    minimum: settings.min,
    max: settings.max,
  }
  return {rules, options: {existingTags: settings.existingTags, matches: settings.matches}}
}

/**
 * #### Thresholds For
 * A run's thresholds at a precision level, worked out from its best matches
 * (#264): {@link levelThresholds}, floored by the run's floors (#266), or by the
 * held calibration's minimums where none have been measured. The panel and
 * staging both work them out through it.
 *
 * Always fresh, so refreshing the matches settles them (Andy, D92). D51 held
 * those last staged under, and asked for the level to be applied again.
 */
export function thresholdsFor(
  outcome: Pick<RunOutcome, 'best' | 'calibration' | 'floors'>,
  precision: Precision,
): Thresholds {
  return levelThresholds(outcome.best.values(), precision, floorsOf(outcome))
}

const floorsOf = (outcome: Pick<RunOutcome, 'calibration' | 'floors'>): Thresholds =>
  outcome.floors ?? calibratedThresholds(outcome.calibration)

/**
 * #### Floored Levels
 * The precision levels that give the same tags because the strong floor sets
 * their threshold, not the level (#320, D113), strictest first; none where
 * fewer than two do. In a taxonomy of about 20 concepts or fewer, the floor's
 * 8% of all pairs is so few tags a document that the looser levels reach it.
 * Levels that agree above the floor, as in a very small collection, aren't
 * among them: more documents would part those.
 */
export function flooredLevels(
  outcome: Pick<RunOutcome, 'best' | 'calibration' | 'floors'>,
): Precision[] {
  if (outcome.best.size === 0) return []
  const floor = floorsOf(outcome).strong
  const levels = PRECISIONS.filter((level) => thresholdsFor(outcome, level).strong === floor)
  return levels.length > 1 ? levels : []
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
  base: Readonly<AutoTagRules>,
  thresholds: Thresholds,
  settings: Readonly<SelectionSettings>,
): RunSelection {
  const {rules, options} = settingsRules(base, thresholds, settings)
  return selectRun(outcome, rules, options)
}
