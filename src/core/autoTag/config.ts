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

import {DEFAULT_SELECTION_RULES, selectionRulesProblems, type SelectionRules} from './selection'

/** What `taxonomyManager({autoTag})` accepts besides `true`. */
export type AutoTagOptions = {
  /** Project-wide rules, over the defaults. A scheme can override them. */
  rules?: Partial<SelectionRules>
}

/** The option, resolved. */
export type AutoTagConfig = {enabled: false} | {enabled: true; rules: SelectionRules}

/**
 * #### Merge Rules
 * `overrides` over `base`, field by field. An override left `undefined` keeps
 * the base's value, and `bands` is replaced whole, since a band's count,
 * minimum and share only make sense together.
 */
export function mergeRules(
  base: Readonly<SelectionRules>,
  overrides?: Partial<SelectionRules> | null,
): SelectionRules {
  const defined = Object.fromEntries(
    Object.entries(overrides ?? {}).filter(([, value]) => value !== undefined),
  ) as Partial<SelectionRules>
  return {...base, ...defined}
}

/**
 * #### Resolve Auto Tag
 * The plugin option, resolved.
 *
 * @throws Error when the project's rules have problems, naming them, so a
 *   misconfigured Studio fails when it starts rather than on a run
 */
export function resolveAutoTag(option: boolean | AutoTagOptions | undefined): AutoTagConfig {
  if (!option) return {enabled: false}
  const rules = mergeRules(DEFAULT_SELECTION_RULES, option === true ? null : option.rules)
  const problems = selectionRulesProblems(rules)
  if (problems.length > 0) {
    throw new Error(
      `[taxonomyManager] the autoTag rules have problems: ${problems.map((p) => p.code).join(', ')}`,
    )
  }
  return {enabled: true, rules}
}
