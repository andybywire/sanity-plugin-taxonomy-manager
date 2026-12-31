import {BarChartIcon} from '@sanity/icons/BarChart'
import {DocumentsIcon} from '@sanity/icons/Documents'
import {EditIcon} from '@sanity/icons/Edit'
import {TagsIcon} from '@sanity/icons/Tags'
import type {StructureBuilder, ListBuilder, DefaultDocumentNodeResolver} from 'sanity/structure'

import {TreeView} from './components/TreeView'
import {TaxonomyConfigContext} from './context'
import type {AutoTagConfig} from './core/autoTag/config'
import {HierarchyIcon} from './static/HierarchyIcon'
import type {Options, TreeViewProps} from './types'
import {ConceptUseView} from './views/ConceptUseView'
import {AutoTagView} from './views/AutoTagView'
import {StatsView} from './views/StatsView'

/**
 * #### Default Desk Structure for Concept and Concept Scheme
 * Sets defaultDocumentNode. Consider exporting in the future,
 * if there is a use case for mixing taxonomy views in the main
 * desk structure.
 */
export const structure = (S: StructureBuilder): ListBuilder =>
  S.list()
    .title('Taxonomy Manager')
    .items([
      S.documentTypeListItem('skosConceptScheme').title('Concept Schemes'),
      S.documentTypeListItem('skosConcept').title('Concepts'),
    ])

/**
 * #### Default Document Node (factory)
 * Builds the `defaultDocumentNode` resolver, closing over plugin config so the
 * structure Tree View can read `ident`, and whether Auto Tag is on, from React
 * context — replacing the old `config.ts` `getPluginConfig` singleton. Called
 * once at plugin init, so the wrapper component identity stays stable across
 * resolver invocations.
 */
export const createDefaultDocumentNode = (
  config: {ident?: Options['ident']; autoTag?: AutoTagConfig} = {},
): DefaultDocumentNodeResolver => {
  // Provide plugin config to the structure Tree View subtree (the only place
  // concept creation reads `ident`). Input-component trees render without this
  // provider and fall back to the context default — they never create concepts.
  const TreeViewWithConfig = (props: TreeViewProps) => (
    <TaxonomyConfigContext.Provider value={{ident: config.ident, autoTag: config.autoTag}}>
      <TreeView {...props} />
    </TaxonomyConfigContext.Provider>
  )

  return (S, {schemaType}) => {
    // Conditionally return a different configuration based on the schema type
    switch (schemaType) {
      case 'skosConceptScheme':
        return S.document().views([
          S.view.component(TreeViewWithConfig).title('Tree View').icon(HierarchyIcon),
          // A sibling view on the same document node, which is what lets it
          // share the Tree View's pane group: opening a concept from either
          // puts it in the same pane, so `core/activeConcept` reads the
          // highlight the same way and switching tabs preserves it.
          S.view.component(StatsView).title('Stats').icon(BarChartIcon),
          S.view.form().icon(EditIcon),
          // Only with AutoTag on: the run it drives is held by the provider the
          // plugin mounts only then (D25, D38).
          ...(config.autoTag?.enabled
            ? [S.view.component(AutoTagView).title('AutoTag').icon(TagsIcon)]
            : []),
        ])
      case 'skosConcept':
        return S.document().views([
          S.view.form().icon(EditIcon),
          S.view.component(ConceptUseView).title('Tagged Resources').icon(DocumentsIcon),
        ])
      default:
        return S.document().views([S.view.form().icon(EditIcon)])
    }
  }
}
