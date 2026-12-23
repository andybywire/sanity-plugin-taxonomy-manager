import type {useClient} from 'sanity'

import {
  resolveAutoTagField,
  withFilterOptions,
  type AutoTagFieldOption,
} from '../core/autoTag/fieldOptions'
import {
  assertBranchId,
  assertSchemeId,
  buildBranchFilterResult,
  type BranchFilterResult,
} from '../core/filters'

type BranchOptions = {
  schemeId: string
  branchId: string
  expanded?: boolean
  browseOnly?: boolean
  autoTag?: AutoTagFieldOption
}

/**
 * #### Reference Field Scheme & Branch Filter
 * A pluggable Function for Filtering to a Top Concept Branch within a SKOS Concept Scheme
 * @param {string} schemeId - The unique six character concept identifier for
 *   the Concept Scheme to which you wish to filter.
 * @param {string} branchId - The unique six character concept identifier of
 *   a branch. Child concepts will be returned.
 * @param {boolean} [expanded] - Set to `true` to display open hierarchy trees for
 *   input components. Input component trees load closed by default.
 * @param {boolean} [browseOnly] - Set to `true` to hide the default Sanity search
 *   input and display only the "Browse Taxonomy Tree" button for selecting terms.
 * @param {boolean | {contentFields?: string[]}} [autoTag] - Turns on Auto Tag for the
 *   field, when the plugin's `autoTag` option is on too. `true` reads the document's
 *   `title` and `body` for its text; `{contentFields}` names the fields to read instead, in order.
 * @returns A reference type filter for the child concepts of the designated branch in the selected Concept Scheme
 * @example
 * ```ts
 * import { branchFilter } from 'sanity-plugin-taxonomy-manager'
 * ...
 * {
 *   name: 'test',
 *   type: 'array',
 *   of: [
 *     {
 *       type: 'reference',
 *       to: {type: 'skosConcept'},
 *       options: {
 *         filter: branchFilter({
 *            schemeId: 'a1b2c3',
 *            branchId: 'd4e5f6',
 *            expanded: true, // optional; defaults to false (closed tree)
 *            browseOnly: true, // optional; hides search input
 *        }),
 *         disableNew: true,
 *       },
 *     },
 *   ],
 * }
 * ```
 */
export const branchFilter = (
  options: BranchOptions,
): (({
  getClient,
}: {
  getClient: (clientOptions: {apiVersion: string}) => ReturnType<typeof useClient>
}) => Promise<BranchFilterResult>) => {
  const {schemeId, branchId = null} = options || {}
  assertSchemeId(schemeId)
  assertBranchId(branchId)
  const autoTag = resolveAutoTagField(options?.autoTag)

  // The options travel on the function, so a walk over the schema can read
  // them without calling it (`core/autoTag/fieldOptions`).
  return withFilterOptions(
    async (props) => {
      const client = props?.getClient({apiVersion: '2023-01-01'})
      if (!client) {
        throw new Error('Client not available')
      }

      // Fetch concepts for the given schemeId and branchId

      const {concepts} = (await client.fetch(
        `{      
        "concepts": *[
          _id in *[_type=="skosConceptScheme" && schemeId == $schemeId].concepts[]._ref
            && ($branchId in broader[]->conceptId
              || $branchId in broader[]->broader[]->conceptId
              || $branchId in broader[]->broader[]->broader[]->conceptId
              || $branchId in broader[]->broader[]->broader[]->broader[]->conceptId
              || $branchId in broader[]->broader[]->broader[]->broader[]->broader[]->conceptId)
          ]._id
      }`,
        {schemeId, branchId},
      )) as {concepts: string[]}
      // schemeId is included in params for use by the ArrayHierarchyInput component
      return buildBranchFilterResult({
        schemeId,
        branchId,
        concepts,
        expanded: options?.expanded,
        browseOnly: options?.browseOnly,
      })
    },
    {schemeId, branchId, autoTag},
  )
}
