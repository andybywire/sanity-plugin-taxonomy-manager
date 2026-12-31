import {visionTool} from '@sanity/vision'
import {defineConfig, type FieldDefinition} from 'sanity'
import {structureTool} from 'sanity/structure'
import {taxonomyManager} from 'sanity-plugin-taxonomy-manager'

import {withSites} from '../demo/presentation'
import {demoWorkspaces} from '../demo/workspaces'
import {corpusSchemaTypes, schemaTypes} from './schemaTypes'

/** Each workspace gets its own plugin instances, and its own fields on concepts. */
const plugins = (baseUri = 'https://example.com/', customConceptFields: FieldDefinition[] = []) => [
  // Default structure tool, so the sample `article` type is browsable.
  structureTool(),
  // The plugin under development — contributes the skosConcept /
  // skosConceptScheme types and its own "Taxonomy" structure tool.
  // Auto Tag on, with the default rules. It registers no schema type, so
  // nothing in the Studio changes until its panels land.
  taxonomyManager({baseUri, customConceptFields, autoTag: true}),
  visionTool(),
]

/**
 * Each workspace has its own base path, as Sanity requires of more than one:
 *
 * - `/dev`, the `dev` dataset: the plugin's fixtures (Deep Scheme, Empty
 *   Scheme, the #173 releases) and the article's field permutations.
 * - `/autotag`, the private `autotag` dataset: Auto Tag's corpus (#195, #200),
 *   kept apart so a full pass scores exactly the corpus. Its embeddings
 *   projection embeds concepts and articles and leaves out the tag fields.
 * - `/demo-<package>`, the `demo` dataset: the demo packages, one workspace
 *   each (`../demo`, `docs/development/demo-packages/plan.md`).
 */
export default defineConfig([
  {
    name: 'default',
    title: 'Taxonomy Manager — Dev',
    basePath: '/dev',
    projectId: 'zw90ihi2',
    dataset: 'dev',
    plugins: plugins(),
    schema: {types: schemaTypes},
  },
  {
    name: 'autotag',
    title: 'Taxonomy Manager — Auto Tag corpus',
    basePath: '/autotag',
    projectId: 'zw90ihi2',
    dataset: 'autotag',
    plugins: plugins(),
    schema: {types: corpusSchemaTypes},
  },
  ...withSites(demoWorkspaces('zw90ihi2', plugins)),
])
