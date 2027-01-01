import {definePlugin} from 'sanity'
import {structureTool} from 'sanity/structure'

import {ReferenceHierarchyInput, ArrayHierarchyInput} from './components/inputs'
import {TreeView} from './components/TreeView'
import {conceptTemplate} from './conceptTemplate'
import {NEW_CONCEPT_TEMPLATE_ID} from './core/newConcept'
import {schemeFilter, branchFilter} from './helpers'
import skosConcept from './skosConcept'
import skosConceptScheme from './skosConceptScheme'
import {HierarchyIcon} from './static/HierarchyIcon'
import {createDefaultDocumentNode, structure} from './structure'
import type {Options} from './types'

/**
 * #### Sanity Taxonomy Manager
 * Defines a Sanity plugin for managing SKOS compliant taxonomies in Sanity Studio.
 * #### Options
 * @param baseUri - The base URI to use for SKOS concepts and concept schemes. BaseURI should follow an IANA http/s scheme and should terminate with either a / or #.
 * @param customConceptFields - An array of additional fields to add to the skosConcept type.
 * @param customSchemeFields - An array of additional fields to add to the skosConceptScheme type.
 * @param optionalFields.mapping - Whether to show the SKOS mapping fields (exactMatch, closeMatch, broadMatch, narrowMatch and relatedMatch) on every concept (default: false). While off, a concept shows only those that hold a value.
 * #### Identifier Configuration
 * @param ident.pattern - The character set to use for identifiers (default: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz').
 * @param ident.length - The length of the generated identifier (default: 6).
 * @param ident.prefix - A prefix to prepend to generated identifiers, for example to use Wikidata style IDs like "Q27521" (default: '').
 * @param ident.regenUi - Whether to display the "Create Unique Identifier" button in the UI by default.
 * @returns A Sanity plugin object.
 */
const taxonomyManager = definePlugin((options?: Options) => {
  const {baseUri, customConceptFields, customSchemeFields, ident} = options || {}

  return {
    name: 'taxonomyManager',
    options,
    schema: {
      types: [
        skosConcept(baseUri, customConceptFields, ident, options?.optionalFields),
        skosConceptScheme(baseUri, customSchemeFields, ident),
      ],
      // The template a concept created from the Tree View opens on (#179).
      templates: (prev) => [...prev, conceptTemplate(baseUri, ident)],
    },
    document: {
      // It only means something opened from a tree, with its parameters.
      newDocumentOptions: (prev) =>
        prev.filter((option) => option.templateId !== NEW_CONCEPT_TEMPLATE_ID),
    },
    plugins: [
      structureTool({
        name: 'taxonomy',
        title: 'Taxonomy',
        structure,
        defaultDocumentNode: createDefaultDocumentNode({ident}),
        icon: HierarchyIcon,
      }),
    ],
  }
})

export {
  taxonomyManager,
  TreeView,
  schemeFilter,
  branchFilter,
  ReferenceHierarchyInput,
  ArrayHierarchyInput,
}
