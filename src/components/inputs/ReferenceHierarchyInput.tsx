import type {Reference} from '@sanity/types'
import type {ObjectFieldProps} from 'sanity'

import type {SemanticSearchConfig} from '../../types'

import {HierarchyInput} from './HierarchyInput'

type ReferenceHierarchyInputProps = ObjectFieldProps<Reference> & {
  semanticSearch?: SemanticSearchConfig
}

/**
 * Input component that replaces Sanity's default reference field input with a
 * hierarchical taxonomy tree browser. Studio users can browse taxonomy terms
 * organized in their scheme hierarchy and select a single term for the field.
 *
 * @remarks
 * - Must be used with a `schemeFilter` or `branchFilter` helper in the field's
 *   `options.filter`. Rendering without a filter will display a configuration warning.
 * - Taxonomy selection is disabled when viewing the published perspective, and when the
 *   field is read-only.
 * - The tree shows the field's term as selected. Clicking it clears the field; clicking another
 *   term sets it, replacing any term the field held. The dialog closes on each change, and a
 *   toast confirms it.
 * - The tree offers published terms, plus a release's own terms when one is selected. Terms that
 *   exist only as drafts are not offered.
 * - When `browseOnly` is set in the filter configuration, Sanity's default search input
 *   is suppressed and only the tree browser is available for term selection.
 * - When `expanded` is set in the filter configuration, the hierarchy tree loads open
 *   by default instead of collapsed. A collapsed tree still opens the branches that hold the
 *   field's terms, so they are on screen.
 *
 * @param props - Standard Sanity `ObjectFieldProps<Reference>` extended with an optional
 *   `semanticSearch` configuration object.
 * @param props.semanticSearch - Optional configuration for AI-assisted term
 *   recommendations. When provided, opening the tree browser scores `skosConcept`
 *   documents against the dataset's embeddings (`text::semanticSimilarity()`) and
 *   annotates matching taxonomy terms with a relevance score to help authors
 *   identify the most appropriate term. Requires dataset embeddings to be enabled.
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
 * import {ReferenceHierarchyInput, schemeFilter} from 'sanity-plugin-taxonomy-manager'
 *
 * defineField({
 *   name: 'gradeLevel',
 *   title: 'Grade Level',
 *   type: 'reference',
 *   to: {type: 'skosConcept'},
 *   options: {
 *     filter: schemeFilter({schemeId: 'f3deba'}),
 *     disableNew: true,
 *   },
 *   components: {field: ReferenceHierarchyInput},
 * })
 * ```
 *
 * @example
 * Branch filter with tree expanded by default:
 * ```js
 * import {ReferenceHierarchyInput, branchFilter} from 'sanity-plugin-taxonomy-manager'
 *
 * defineField({
 *   name: 'topics',
 *   title: 'Topics',
 *   type: 'reference',
 *   to: {type: 'skosConcept'},
 *   options: {
 *     filter: branchFilter({schemeId: 'cf76c1', branchId: '1e5e6c', expanded: true}),
 *     disableNew: true,
 *   },
 *   components: {field: ReferenceHierarchyInput},
 * })
 * ```
 *
 * @example
 * Browse-only mode (suppresses the default Sanity search input):
 * ```js
 * import {ReferenceHierarchyInput, branchFilter} from 'sanity-plugin-taxonomy-manager'
 *
 * defineField({
 *   name: 'topics',
 *   title: 'Topics',
 *   type: 'reference',
 *   to: {type: 'skosConcept'},
 *   options: {
 *     filter: branchFilter({schemeId: 'cf76c1', branchId: '1e5e6c', browseOnly: true}),
 *     disableNew: true,
 *   },
 *   components: {field: ReferenceHierarchyInput},
 * })
 * ```
 *
 * @example
 * AI-assisted recommendations via dataset embeddings:
 * ```jsx
 * import {ReferenceHierarchyInput, schemeFilter} from 'sanity-plugin-taxonomy-manager'
 *
 * defineField({
 *   name: 'topics',
 *   title: 'Topics',
 *   type: 'reference',
 *   to: [{type: 'skosConcept'}],
 *   options: {
 *     filter: schemeFilter({schemeId: 'f3deba'}),
 *     disableNew: true,
 *   },
 *   components: {
 *     field: (props) => (
 *       <ReferenceHierarchyInput
 *         {...props}
 *         semanticSearch={{
 *           fieldReferences: ['title', 'metaDescription'],
 *           maxResults: 4,
 *         }}
 *       />
 *     ),
 *   },
 * })
 * ```
 *
 * @see {@link ArrayHierarchyInput} for multi-value `array` fields
 * @see {@link schemeFilter} for filtering by a full concept scheme
 * @see {@link branchFilter} for filtering by a branch within a concept scheme
 */
export function ReferenceHierarchyInput(props: ReferenceHierarchyInputProps) {
  return <HierarchyInput {...props} componentName="ReferenceHierarchyInput" />
}
