import type {useClient} from 'sanity'

import {
  resolveAutoTagField,
  withFilterOptions,
  type AutoTagFieldOption,
} from '../core/autoTag/fieldOptions'
import {assertSchemeId, buildSchemeFilterResult, type SchemeFilterResult} from '../core/filters'

type SchemeOptions = {
  schemeId: string
  expanded?: boolean
  browseOnly?: boolean
  autoTag?: AutoTagFieldOption
}

/**
 * #### Reference Field Scheme Filter
 * Pluggable Function for Filtering to a Single SKOS Concept Scheme.
 * @param {string} schemeId - The unique six character concept identifier for
 *   the Concept Scheme to which you wish to filter.
 * @param {boolean} [expanded] - Set to `true` to display open hierarchy trees for
 *   input components. Input component trees load closed by default.
 * @param {boolean} [browseOnly] - Set to `true` to hide the default Sanity search
 *   input and display only the "Browse Taxonomy Tree" button for selecting terms.
 * @param {boolean | {contentFields?: string[]}} [autoTag] - Turns on Auto Tag for the
 *   field, when the plugin's `autoTag` option is on too. `true` reads the document's
 *   `title` and `body` for its text; `{contentFields}` names the fields to read instead, in order.
 * @returns A reference type filter for Concepts and Top Concepts in
 *   the selected Concept Scheme test
 * @example
 * ```ts
 * import { schemeFilter } from 'sanity-plugin-taxonomy-manager'
 * ...
 * {
 *   name: 'test',
 *   type: 'array',
 *   of: [
 *     {
 *       type: 'reference',
 *       to: {type: 'skosConcept'},
 *       options: {
 *         filter: schemeFilter({
 *            schemeId: 'a1b2c3',
 *            expanded: true, // optional; defaults to false (closed tree)
 *            browseOnly: true, // optional; hides search input
 *          }),
 *         disableNew: true,
 *       },
 *     },
 *   ],
 * }
 * ```
 */
export const schemeFilter = (
  options: SchemeOptions,
): (({
  getClient,
}: {
  getClient: (clientOptions: {apiVersion: string}) => ReturnType<typeof useClient>
}) => Promise<SchemeFilterResult>) => {
  // Get and validate the schemeId from options
  const {schemeId} = options || {}
  assertSchemeId(schemeId)
  const autoTag = resolveAutoTagField(options?.autoTag)

  // The options travel on the function, so a walk over the schema can read
  // them without calling it (`core/autoTag/fieldOptions`).
  return withFilterOptions(
    async (props) => {
      const client = props?.getClient({apiVersion: '2025-02-19'})
      if (!client) {
        throw new Error('Client not available')
      }
      // Fetch concepts and topConcepts for the given schemeId

      const {concepts, topConcepts} = (await client.fetch(
        `{
      "concepts": *[_type=="skosConceptScheme" && schemeId == "${schemeId}"].concepts[]._ref,
      "topConcepts": *[_type=="skosConceptScheme" && schemeId == "${schemeId}"].topConcepts[]._ref
    }`,
      )) as {concepts: string[]; topConcepts: string[]}
      // schemeId is included in params for use by the ArrayHierarchyInput component
      return buildSchemeFilterResult({
        schemeId,
        concepts,
        topConcepts,
        expanded: options?.expanded,
        browseOnly: options?.browseOnly,
      })
    },
    {schemeId, branchId: null, autoTag},
  )
}
