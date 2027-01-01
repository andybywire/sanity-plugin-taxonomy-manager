# Sanity Taxonomy Manager

![NPM Version](https://img.shields.io/npm/v/sanity-plugin-taxonomy-manager)
![License](https://img.shields.io/npm/l/sanity-plugin-taxonomy-manager)

### Create, deploy, and manage SKOS compliant taxonomies, thesauri, and classification schemes in Sanity Studio.

![taxonomy manager plugin screenshot](docs/_images/taxonomyManager.png)

## Features

- Visual hierarchy editing for taxonomy creation and management
- Hierarchical field components for content tagging
- Drag-and-drop hierarchy editing
- Stats view for term use reporting and governance
- AutoTag, for tagging content by meaning with Sanity's dataset embeddings
- Support for preferred, alternative, and hidden labels
- Support for scope notes, examples, and history and documentation notes
- Support for custom fields for both concepts and schemes
- Validation rules for preventing common taxonomy errors and encouraging best practices
- Standards-compliant architecture for data portability to and interoperability with other SKOS compliant tools

## Documentation

For full documentation, visit [sanitytaxonomymanager.com](https://sanitytaxonomymanager.com).

## Installation

> Compatible with **Sanity Studio v6.9.2 and later — including Studio v7** (React 19.2+, Node 22.12+). For Sanity Studio v5, use plugin `5.x`.

In your Sanity project folder, run:

```bash
npm install sanity-plugin-taxonomy-manager
# or
pnpm add sanity-plugin-taxonomy-manager
# or
yarn add sanity-plugin-taxonomy-manager
```

## Basic Configuration

Add the plugin to your [project configuration](https://www.sanity.io/docs/configuration#51515480034b) to add the Taxonomy Manager Tool to your studio workspace.

```js
// sanity.config.js

import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {taxonomyManager} from 'sanity-plugin-taxonomy-manager'
import {schemaTypes} from './schemas'

export default defineConfig({
  name: 'default',
  title: 'Sanity Studio',
  projectId: '<projectId>',
  dataset: 'production',
  plugins: [
    structureTool(),
    // Include the taxonomy manager plugin
    taxonomyManager({
      // Optional: Set a Base URI to use for new concepts & concept schemes
      baseUri: 'https://example.com/vocab/',
      // Optional: Use `customConceptFields` and `customSchemeFields` keys to add custom fields to Concept or Concept Scheme document types
      customConceptFields: [
        {
          name: 'source',
          title: 'Source',
          type: 'string',
          description: 'Where this term or its definition comes from',
        },
      ],
      // Optional: Show the SKOS mapping fields, for links to other vocabularies
      optionalFields: {mapping: true},
    }),
  ],
  schema: {
    types: schemaTypes,
  },
})
```

The plugin adds `skosConcept` and `skosConceptScheme` document types to your studio. Use a filter on `documentTypeListItems` in the [desk tool configuration](https://www.sanity.io/docs/desk-tool-api) to exclude taxonomy manager document types from your main document view.

```js
// sanity.config.js

import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {taxonomyManager} from 'sanity-plugin-taxonomy-manager'
import {schemaTypes} from './schemas'

export default defineConfig({
  name: 'default',
  title: 'Sanity Studio',
  projectId: '<projectId>',
  dataset: 'production',
  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title('Content')
          .items([
            ...S.documentTypeListItems().filter(
              (listItem) => !['skosConcept', 'skosConceptScheme'].includes(listItem.getId())
            ),
          ]),
    }),
    taxonomyManager(),
  ],
  schema: {
    types: schemaTypes,
  },
})
```

## Development

This repo bundles a dev Studio as a workspace member (`studio/`). Run it and open the **Taxonomy** tool:

```bash
pnpm dev
```

See the [development docs](docs/development/README.md) for details on plugin design intent, architecture, and functional composition. 

## License

MIT © Andy Fitzgerald
See LICENSE
