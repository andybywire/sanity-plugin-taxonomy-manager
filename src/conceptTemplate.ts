import {uuid} from '@sanity/uuid'
import type {InitialValueResolverContext, Template} from 'sanity'

import {createId} from './core/createId'
import {NEW_CONCEPT_TEMPLATE_ID, newConceptInitialValue} from './core/newConcept'
import {defaultBaseIri} from './helpers/defaultBaseIri'
import type {Options} from './types'

/**
 * #### New Concept Template
 * The initial-value template a concept created from the Tree View opens on.
 *
 * Studio's own "Create new" pattern: the pane opens on a fresh id with this
 * template, and Studio writes the document, a draft or a release version, on
 * the first edit. Until then the concept doesn't exist, so it isn't validated,
 * and its required label isn't marked as an error the moment it opens
 * ([#179](https://github.com/andybywire/sanity-plugin-taxonomy-manager/issues/179)).
 *
 * The value is decided in `core/newConcept`; this supplies what that can't
 * be, which is a fresh identifier, a fresh key for the broader reference, and
 * the fallback base IRI, which may need a query. The identifier is generated
 * per concept here. The concept type's own `conceptId` initial value is a
 * single string computed when the schema is built.
 *
 * Registered by the plugin and kept out of the New document menu, since it
 * only means something opened from a tree with its parameters.
 */
export function conceptTemplate(baseUri: Options['baseUri'], ident: Options['ident']): Template {
  return {
    id: NEW_CONCEPT_TEMPLATE_ID,
    title: 'Concept',
    schemaType: 'skosConcept',
    parameters: [
      {name: 'broaderId', type: 'string'},
      {name: 'broaderWeak', type: 'boolean'},
      {name: 'baseIri', type: 'string'},
    ],
    // `params` arrive through the pane's URL; `newConceptInitialValue` checks
    // each one's type rather than trusting it.
    value: async (
      rawParams: Record<string, unknown> | undefined,
      context: InitialValueResolverContext,
    ) => {
      const params = rawParams ?? {}
      return newConceptInitialValue(params, {
        conceptId: createId(ident),
        broaderKey: uuid(),
        fallbackBaseIri:
          typeof params.baseIri === 'string'
            ? undefined
            : await defaultBaseIri(baseUri, context.getClient),
      })
    },
  }
}
