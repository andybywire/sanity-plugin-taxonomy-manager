import type {ArrayFieldProps} from 'sanity'

import type {SemanticSearchConfig} from '../../types'

import {HierarchyInput} from './HierarchyInput'

type ArrayHierarchyInputProps = ArrayFieldProps & {
  semanticSearch?: SemanticSearchConfig
}

/**
 * Input component that replaces Sanity's default array field input with a
 * hierarchical taxonomy tree browser. Studio users can browse taxonomy terms
 * organized in their scheme hierarchy and select terms to add to the array field.
 *
 * @remarks
 * - Must be used with a `schemeFilter` or `branchFilter` helper in the field's
 *   `options.filter`. Rendering without a filter will display a configuration warning.
 * - Supports only **single-schema arrays** (i.e., `of: [{type: 'reference'}]`). Arrays
 *   with multiple schema types will render a warning and fall back to the default input.
 * - Taxonomy selection is disabled when viewing the published perspective, and when the
 *   field is read-only.
 * - The tree shows every term the field holds as selected. Clicking one removes it (every copy,
 *   if the array holds it more than once); clicking another adds it. The dialog stays open, so
 *   several terms can be added or removed in one visit.
 * - The tree offers published terms, plus a release's own terms when one is selected. Terms that
 *   exist only as drafts are not offered.
 * - When `browseOnly` is set in the filter configuration, Sanity's default search input
 *   is suppressed and only the tree browser is available for term selection.
 * - When `expanded` is set in the filter configuration, the hierarchy tree loads open
 *   by default instead of collapsed. A collapsed tree still opens the branches that hold the
 *   field's terms, so they are on screen.
 *
 * @param props - Standard Sanity `ArrayFieldProps` extended with an optional
 *   `semanticSearch` configuration object.
 * @param props.semanticSearch - Optional configuration for AI-assisted term
 *   recommendations. When provided, opening the tree browser scores `skosConcept`
 *   documents against the dataset's embeddings (`text::semanticSimilarity()`) and
 *   annotates matching taxonomy terms with a relevance score to help authors
 *   identify the most appropriate terms. Requires dataset embeddings to be enabled.
 * @param props.semanticSearch.fieldReferences - An array of field names from the
 *   current document whose values are concatenated and sent as the search query.
 *   All listed fields must contain values when the tree browser is opened; empty
 *   fields will display a message in the tree view rather than scores.
 * @param props.semanticSearch.maxResults - Maximum number of semantically matching
 *   terms to return. Defaults to `3`.
 *
 * @example
 * Basic usage with a scheme filter:
 * ```js
 * import {ArrayHierarchyInput, schemeFilter} from 'sanity-plugin-taxonomy-manager'
 *
 * defineField({
 *   name: 'categories',
 *   title: 'Categories',
 *   type: 'array',
 *   of: [
 *     {
 *       type: 'reference',
 *       to: {type: 'skosConcept'},
 *       options: {
 *         filter: schemeFilter({schemeId: 'f3deba'}),
 *         disableNew: true,
 *       },
 *     },
 *   ],
 *   components: {field: ArrayHierarchyInput},
 * })
 * ```
 *
 * @example
 * Branch filter with tree expanded by default:
 * ```js
 * import {ArrayHierarchyInput, branchFilter} from 'sanity-plugin-taxonomy-manager'
 *
 * defineField({
 *   name: 'habitats',
 *   title: 'Habitats',
 *   type: 'array',
 *   of: [
 *     {
 *       type: 'reference',
 *       to: {type: 'skosConcept'},
 *       options: {
 *         filter: branchFilter({schemeId: 'cf76c1', branchId: '1e5e6c', expanded: true}),
 *         disableNew: true,
 *       },
 *     },
 *   ],
 *   components: {field: ArrayHierarchyInput},
 * })
 * ```
 *
 * @example
 * Browse-only mode (suppresses the default Sanity search input):
 * ```js
 * import {ArrayHierarchyInput, branchFilter} from 'sanity-plugin-taxonomy-manager'
 *
 * defineField({
 *   name: 'habitats',
 *   title: 'Habitats',
 *   type: 'array',
 *   of: [
 *     {
 *       type: 'reference',
 *       to: {type: 'skosConcept'},
 *       options: {
 *         filter: branchFilter({schemeId: 'cf76c1', branchId: '1e5e6c', browseOnly: true}),
 *         disableNew: true,
 *       },
 *     },
 *   ],
 *   components: {field: ArrayHierarchyInput},
 * })
 * ```
 *
 * @example
 * AI-assisted recommendations via an embeddings index:
 * ```jsx
 * import {ArrayHierarchyInput, branchFilter} from 'sanity-plugin-taxonomy-manager'
 *
 * defineField({
 *   name: 'categories',
 *   title: 'Categories',
 *   type: 'array',
 *   of: [
 *     {
 *       type: 'reference',
 *       to: [{type: 'skosConcept'}],
 *       options: {
 *         filter: branchFilter({schemeId: 'f3deba', branchId: '25f826'}),
 *         disableNew: true,
 *       },
 *     },
 *   ],
 *   components: {
 *     field: (props) => (
 *       <ArrayHierarchyInput
 *         {...props}
 *         semanticSearch={{
 *           fieldReferences: ['title', 'description'],
 *           maxResults: 4,
 *         }}
 *       />
 *     ),
 *   },
 * })
 * ```
 *
 * @see {@link ReferenceHierarchyInput} for single-value `reference` fields
 * @see {@link schemeFilter} for filtering by a full concept scheme
 * @see {@link branchFilter} for filtering by a branch within a concept scheme
 */
export function ArrayHierarchyInput(props: ArrayHierarchyInputProps) {
  return <HierarchyInput {...props} componentName="ArrayHierarchyInput" />
}
