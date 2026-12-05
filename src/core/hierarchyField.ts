/**
 * The two field shapes the hierarchy input serves: a single `reference`, or an
 * `array` of references. Everything that differs between the two inputs
 * follows from this — where the filter lives, what the value looks like, and
 * how a selection is written.
 */
export type HierarchyFieldKind = 'reference' | 'array'

/**
 * Why a field cannot host the hierarchy input, if it cannot:
 *
 * - `missing-filter` — no `schemeFilter()` or `branchFilter()` on the field.
 * - `misconfigured-filter` — a helper referenced rather than called. A
 *   resolved helper takes one argument; a zero-arity function is the helper
 *   itself, passed by mistake.
 * - `multi-schema` — an array with more than one member type, which the input
 *   does not support.
 */
export type HierarchyFieldProblem = 'missing-filter' | 'misconfigured-filter' | 'multi-schema'

/**
 * The part of a field's schema type these functions read. Structural, so the
 * core takes no dependency on Studio's schema types; a real `SchemaType`
 * satisfies it.
 */
export type HierarchyFieldSchemaType = {
  jsonType?: string
  options?: unknown
  of?: ReadonlyArray<{options?: unknown}>
}

type WithFilter = {filter?: (...args: never[]) => unknown}

/**
 * #### Hierarchy Field Kind
 * An array field is an array; anything else the input is placed on is a
 * reference, which Studio types as an object.
 */
export function hierarchyFieldKind(schemaType: HierarchyFieldSchemaType): HierarchyFieldKind {
  return schemaType.jsonType === 'array' ? 'array' : 'reference'
}

/**
 * #### Hierarchy Field Filter
 * The field's `schemeFilter()`/`branchFilter()`: on a reference field's own
 * options, and on an array field's member type — the reference inside it —
 * since that is where Studio reads a reference filter from.
 */
export function hierarchyFieldFilter<F extends (...args: never[]) => unknown>(
  schemaType: HierarchyFieldSchemaType,
): F | undefined {
  const options =
    hierarchyFieldKind(schemaType) === 'array' ? schemaType.of?.[0]?.options : schemaType.options
  return (options as WithFilter | undefined)?.filter as F | undefined
}

/**
 * #### Hierarchy Field Problem
 * What stops this field from hosting the input, or `null` when nothing does.
 * The filter is checked before the member count, which is the order the array
 * input has always reported them in.
 */
export function hierarchyFieldProblem(
  schemaType: HierarchyFieldSchemaType,
): HierarchyFieldProblem | null {
  const filter = hierarchyFieldFilter(schemaType)
  if (!filter) return 'missing-filter'
  if (filter.length === 0) return 'misconfigured-filter'
  if (hierarchyFieldKind(schemaType) === 'array' && (schemaType.of?.length ?? 0) > 1) {
    return 'multi-schema'
  }
  return null
}
