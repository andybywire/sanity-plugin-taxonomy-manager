/**
 * #### Selection Settings
 * The panel's Matching Behavior controls (D46 in `session-1-decisions.md`), as
 * selection takes them: the precision level, existing tags, the matches
 * option, and a min and max tag count per field, with the strong and good
 * thresholds they apply.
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
  /** `strong`, `strong-and-good` or `every-field`: the panel's Best, Best and good, and All matches. */
  matches: Matches
  /** How many tags a field gets at least, under `every-field` alone. */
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
 * before the cap are brought within it.
 */
export function panelSettings(settings: Readonly<SelectionSettings>): SelectionSettings {
  const max = Math.min(MAX_TAG_COUNT, Math.max(1, Math.round(settings.max)))
  const min = Math.min(max, Math.max(0, Math.round(settings.min)))
  return {...settings, max, min}
}

/**
 * D46's defaults, which "Reset to default" restores: Strict, re-evaluate, all
 * matches, min 1, max 4.
 */
export const DEFAULT_SELECTION_SETTINGS: Readonly<SelectionSettings> = Object.freeze({
  precision: 'strict',
  existingTags: 'reevaluate',
  matches: 'every-field',
  min: 1,
  max: 4,
})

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
 * A run's thresholds at a precision level: at the level last staged under,
 * the thresholds it staged at, held so tags don't shift under people as
 * content changes (#267, D12, D41); at any other level, worked out fresh
 * ({@link freshThresholds}). The panel and staging both work them out through
 * it.
 */
export function thresholdsFor(
  outcome: Pick<RunOutcome, 'best' | 'calibration' | 'floors' | 'held'>,
  precision: Precision,
): Thresholds {
  const {held} = outcome
  if (held && held.settings.precision === precision) return held.thresholds
  return freshThresholds(outcome, precision)
}

/**
 * #### Fresh Thresholds
 * A level's thresholds worked out again from the run's best matches, held or
 * not (#264): {@link levelThresholds}, floored by the run's floors (#266), or
 * by the held calibration's minimums where none have been measured.
 */
export function freshThresholds(
  outcome: Pick<RunOutcome, 'best' | 'calibration' | 'floors'>,
  precision: Precision,
): Thresholds {
  const floors = outcome.floors ?? calibratedThresholds(outcome.calibration)
  return levelThresholds(outcome.best.values(), precision, floors)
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

/**
 * What re-applying the held level would change (#267, D41): the level's fresh
 * thresholds, and how many tags and documents would change under them.
 */
export type LevelDrift = {
  thresholds: Thresholds
  /** Documents with a field whose tags would differ. */
  documents: number
  /** Tags that would be added or taken off, against the held thresholds' selection. */
  tags: number
}

/**
 * #### Level Drift
 * Whether the held level would now give different thresholds (#267, D41),
 * the free note that replaces D37's drift advice: only when re-applying it
 * would change at least one tag. Selection under the held thresholds and under
 * fresh ones, both from the run's whole outcome, are compared field by field.
 *
 * @param settings - the panel's settings: a note only while their level is
 *   the one held, since any other level's thresholds are fresh already
 * @returns `null` when nothing is held, another level is set, or re-applying
 *   the level would change no tag
 */
export function levelDrift(
  outcome: Pick<RunOutcome, 'fields' | 'context' | 'best' | 'calibration' | 'floors' | 'held'>,
  base: Readonly<AutoTagRules>,
  settings: Readonly<SelectionSettings>,
): LevelDrift | null {
  const {held} = outcome
  if (!held || held.settings.precision !== settings.precision) return null
  const fresh = freshThresholds(outcome, settings.precision)
  if (fresh.strong === held.thresholds.strong && fresh.good === held.thresholds.good) return null
  const before = selectWithSettings(outcome, base, held.thresholds, settings)
  const after = selectWithSettings(outcome, base, fresh, settings)
  let documents = 0
  let tags = 0
  for (const [document, plans] of after) {
    let changed = 0
    for (const [field, plan] of plans) {
      const was = new Set(
        before
          .get(document)
          ?.get(field)
          ?.tags.map((t) => t.concept),
      )
      const now = new Set(plan.tags.map((t) => t.concept))
      for (const concept of now) if (!was.has(concept)) changed += 1
      for (const concept of was) if (!now.has(concept)) changed += 1
    }
    if (changed > 0) {
      documents += 1
      tags += changed
    }
  }
  return tags > 0 ? {thresholds: fresh, documents, tags} : null
}
