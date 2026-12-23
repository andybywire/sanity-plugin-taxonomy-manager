/**
 * #### Auto Tag Configuration
 * The plugin's `autoTag` option, resolved: whether Auto Tag is on, and the
 * project's rules (D4 and D17 in `session-1-decisions.md`).
 *
 * `autoTag: true` turns it on with the default rules; `autoTag: {rules}` also
 * sets project-wide defaults, which a scheme can override in its own record
 * (`./records`). Absent or `false`, it is off.
 *
 * Turning it on registers no schema type. The records are written as
 * documents of types the schema doesn't know, so they stay out of every
 * Studio's structure, search and create menus (D17).
 *
 * Pure.
 */

import type {AutoTagRules, Specificity, TopConcepts} from './selection'

/**
 * The plugin's defaults (#268): narrower concepts win, top concepts compete
 * only as leaves (D11), and a document scored on its own shortlists the
 * research's 15 concepts. The bands, minimum and max that were here are the
 * panel's settings now (D46), and the shares the floors' (D50).
 */
export const DEFAULT_AUTO_TAG_RULES: Readonly<AutoTagRules> = Object.freeze({
  specificity: 'narrower-wins',
  topConcepts: 'leaves',
  shortlistSize: 15,
})

/**
 * The most searches one run may spend before it is refused. A run over it
 * doesn't start; the panel says why. 1,000 since #281 (Andy, 2026-12-18): a
 * full pass costs one search per candidate for every 199 documents (D62), so
 * 100 refused a first pass over about 600 documents at 36 concepts. 1,000 is
 * the Growth plan's monthly searches; the panel shows a run's cost before it
 * spends (D46). It was 100 from D22.
 */
export const DEFAULT_SEARCH_CAP = 1000

/** What `taxonomyManager({autoTag})` accepts besides `true`. */
export type AutoTagOptions = {
  /**
   * Rules for which concepts can tag a document, for every scheme in the
   * project: `specificity`, `topConcepts` and `shortlistSize`. Each one left
   * out keeps its default.
   */
  rules?: Partial<AutoTagRules>
  /**
   * The most semantic searches one run may use (default: 1000). A run that
   * needs more doesn't start, and the AutoTag view says so.
   */
  searchCap?: number
}

/** The option, resolved. */
export type AutoTagConfig =
  {enabled: false} | {enabled: true; rules: AutoTagRules; searchCap: number}

/** What can be wrong with the option's rules, for a configuration UI to show. */
export type AutoTagRulesProblem =
  {code: 'specificity'} | {code: 'top-concepts'} | {code: 'shortlist-size'}

const SPECIFICITIES: readonly Specificity[] = ['narrower-wins', 'off']
const TOP_CONCEPTS: readonly TopConcepts[] = ['leaves', 'never', 'always']

/**
 * #### Auto Tag Rules Problems
 * Everything wrong with `rules`; empty when they can be used. A specificity
 * or top-concepts value not among the known ones, or a shortlist size that
 * isn't a whole number of at least one.
 */
export function autoTagRulesProblems(rules: Readonly<AutoTagRules>): AutoTagRulesProblem[] {
  const problems: AutoTagRulesProblem[] = []
  if (!SPECIFICITIES.includes(rules.specificity)) problems.push({code: 'specificity'})
  if (!TOP_CONCEPTS.includes(rules.topConcepts)) problems.push({code: 'top-concepts'})
  if (!Number.isInteger(rules.shortlistSize) || rules.shortlistSize < 1) {
    problems.push({code: 'shortlist-size'})
  }
  return problems
}

/**
 * #### Merge Rules
 * `overrides` over `base`, rule by rule. An override left `undefined` keeps
 * the base's value, and anything but the three rules is ignored: a scheme's
 * stored rules may predate #268, with bands, a minimum or a max.
 */
export function mergeRules(
  base: Readonly<AutoTagRules>,
  overrides?: Partial<AutoTagRules> | null,
): AutoTagRules {
  const pick = <K extends keyof AutoTagRules>(key: K): AutoTagRules[K] =>
    overrides?.[key] ?? base[key]
  return {
    specificity: pick('specificity'),
    topConcepts: pick('topConcepts'),
    shortlistSize: pick('shortlistSize'),
  }
}

/**
 * #### Resolve Auto Tag
 * The plugin option, resolved.
 *
 * @throws Error when the project's rules have problems, naming them, or the
 *   search cap isn't a whole number of at least one, so a misconfigured
 *   Studio fails when it starts rather than on a run
 */
export function resolveAutoTag(option: boolean | AutoTagOptions | undefined): AutoTagConfig {
  if (!option) return {enabled: false}
  const options = option === true ? {} : option
  const rules = mergeRules(DEFAULT_AUTO_TAG_RULES, options.rules)
  const problems = autoTagRulesProblems(rules)
  if (problems.length > 0) {
    throw new Error(
      `[taxonomyManager] the autoTag rules have problems: ${problems.map((p) => p.code).join(', ')}`,
    )
  }
  const searchCap = options.searchCap ?? DEFAULT_SEARCH_CAP
  if (!Number.isInteger(searchCap) || searchCap < 1) {
    throw new Error(
      `[taxonomyManager] autoTag.searchCap must be a whole number of at least one, not ${searchCap}`,
    )
  }
  return {enabled: true, rules, searchCap}
}
