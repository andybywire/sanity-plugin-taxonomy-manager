import {definePlugin} from 'sanity'
import {structureTool} from 'sanity/structure'

import {autoTagLayout} from './components/AutoTagLayout'
import {ReferenceHierarchyInput, ArrayHierarchyInput} from './components/inputs'
import {TreeView} from './components/TreeView'
import {conceptTemplate} from './conceptTemplate'
import {resolveAutoTag} from './core/autoTag/config'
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
 * #### AutoTag Configuration
 * @param autoTag - Turns on AutoTag, which tags documents by matching them to a scheme's concepts with the dataset's embeddings: `true` for the defaults, or an object with any of the options below. Off when absent. Each field to tag also turns it on, in its filter: `schemeFilter({schemeId, autoTag: true})`. An option that isn't valid throws when the Studio starts.
 * @param autoTag.searchCap - The most semantic searches one run may use (default: 1000). A run that needs more doesn't start, and the AutoTag view says so. Searches count toward your Sanity plan's quota.
 * @param autoTag.rules - Rules for which concepts can tag a document, for every scheme in the project.
 * @param autoTag.rules.specificity - Whether a field can hold a concept beside its own broader concept: `'narrower-wins'` keeps only the narrower one, `'off'` allows both (default: 'narrower-wins').
 * @param autoTag.rules.topConcepts - Which top concepts can be tags: `'leaves'` only those with no narrower concepts, `'never'` none, `'always'` all of them (default: 'leaves').
 * @param autoTag.rules.shortlistSize - How many concepts a new or edited document's own text shortlists, to be scored against it (default: 15). More may find more matches, and uses more searches. Ranking one document's matches from its own input scores at most 8.
 * @returns A Sanity plugin object.
 */
const taxonomyManager = definePlugin((options?: Options) => {
  const {baseUri, customConceptFields, customSchemeFields, ident} = options || {}
  // Resolved once, here, so rules with problems fail the Studio at start.
  const autoTag = resolveAutoTag(options?.autoTag)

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
    // A scheme run is held around the Studio's layout, so it outlives the panel (D25).
    ...(autoTag.enabled ? {studio: {components: {layout: autoTagLayout(autoTag)}}} : {}),
    plugins: [
      structureTool({
        name: 'taxonomy',
        title: 'Taxonomy',
        structure,
        defaultDocumentNode: createDefaultDocumentNode({ident, autoTag}),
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
