/**
 * #### Field Options
 * A field's Auto Tag options, and how a filter carries them (D4 in
 * `session-1-decisions.md`).
 *
 * Auto Tag's scheme panel finds the fields bound to a scheme by walking the
 * schema, so a field's options have to be visible there. Props passed through
 * a wrapper component are not. The filter helpers already hold a field's
 * taxonomy options (`expanded`, `browseOnly`), so they hold Auto Tag's too:
 * `schemeFilter({schemeId, autoTag: true})`. The function a helper returns
 * carries its options under a symbol, so the walk reads them without calling
 * the filter, which would cost a fetch per field.
 *
 * Pure.
 */

/**
 * The text a field's document is chunked from, when no content fields are given.
 * One a type doesn't have is skipped.
 */
export const DEFAULT_CONTENT_FIELDS: readonly string[] = Object.freeze(['title', 'body'])

/** What a filter helper's `autoTag` option accepts. */
export type AutoTagFieldOption = boolean | {contentFields?: readonly string[]}

/** A field's Auto Tag options, resolved. */
export type AutoTagFieldConfig = {
  /** The document's fields chunked for its shortlist, in order (`./chunks`). */
  contentFields: string[]
}

/** What a filter helper carries on the function it returns. */
export type FilterOptions = {
  schemeId: string
  branchId: string | null
  /** `null` when Auto Tag is off for the field. */
  autoTag: AutoTagFieldConfig | null
}

/** Registered globally, so two copies of the plugin read each other's filters. */
const FILTER_OPTIONS = Symbol.for('sanity-plugin-taxonomy-manager.filterOptions')

/**
 * #### Resolve Auto Tag Field
 * A helper's `autoTag` option, resolved: `null` when off, the default content
 * fields for `true`.
 *
 * @throws TypeError for content fields that aren't a non-empty list of field
 *   names, so a misconfigured schema fails where it is defined
 */
export function resolveAutoTagField(
  option: AutoTagFieldOption | undefined,
): AutoTagFieldConfig | null {
  if (!option) return null
  if (option === true || option.contentFields === undefined) {
    return {contentFields: [...DEFAULT_CONTENT_FIELDS]}
  }
  const fields = option.contentFields
  if (
    !Array.isArray(fields) ||
    fields.length === 0 ||
    fields.some((field) => typeof field !== 'string' || !field)
  ) {
    throw new TypeError(
      '[taxonomyManager] autoTag.contentFields must be a non-empty list of field names',
    )
  }
  return {contentFields: [...fields]}
}

/**
 * #### With Filter Options
 * `filter`, carrying `options` under a symbol: non-enumerable, so the function
 * is otherwise unchanged, its arity included, which the inputs check.
 */
export function withFilterOptions<F extends object>(filter: F, options: FilterOptions): F {
  Object.defineProperty(filter, FILTER_OPTIONS, {value: options, enumerable: false})
  return filter
}

/** #### Read Filter Options: what a helper-made filter carries, or `null` for anything else. */
export function readFilterOptions(filter: unknown): FilterOptions | null {
  if (typeof filter !== 'function') return null
  return (filter as unknown as Record<symbol, FilterOptions | undefined>)[FILTER_OPTIONS] ?? null
}
