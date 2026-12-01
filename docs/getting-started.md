# Getting Started

## Installation

> [!NOTE]
> Requires **Sanity Studio v6.9.2 or later**, with React 19.2+ and Node 22.12+.
> Studio v6.9.2 is where Sanity moved to `@sanity/ui` v4, which this plugin builds on.
> For Sanity Studio v5, use the plugin's `5.x` line.

In your Sanity project folder, run:

```bash
npm install sanity-plugin-taxonomy-manager
# or
pnpm add sanity-plugin-taxonomy-manager
# or
yarn add sanity-plugin-taxonomy-manager
```

## Configuration

Add `taxonomyManager()` to the plugins array of your [project configuration](https://www.sanity.io/docs/configuration#51515480034b). This will make the Taxonomy Manager Tool available in your studio workspace.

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
      baseUri: 'https://example.com/',
    }),
  ],
  schema: {
    types: schemaTypes,
  },
})
```

The plugin adds `skosConcept` and `skosConceptScheme` document types to your studio. If you display all documents by default, you can use a filter on `documentTypeListItems` in the [desk tool configuration](https://www.sanity.io/docs/desk-tool-api) to exclude taxonomy manager document types from your main document view.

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
    taxonomyManager({
      baseUri: 'https://example.com/',
    }),
  ],
  schema: {
    types: schemaTypes,
  },
})
```

## Options

### Base URI

The `baseUri` option allows you to set a default URI (Uniform Resource Identifier) for new concepts and concept schemes. Unique identifiers allow for the clear and unambiguous identification of concepts across namespaces, for example between `https://shipparts.com/vocab/Bow` and `https://wrappingsupplies.com/vocab/Bow`. The base URI of these concepts is `https://shipparts.com/vocab/` and `https://wrappingsupplies.com/vocab/`, respectively.

- In most cases, it makes sense for your base URI to be a directory or subdirectory of your website.
- In all cases, the URI you choose should be in a domain that you control.
- The `baseUri` default is optional. If you omit it, the Base URI for new concepts and concept schemes is pre-populated based on the most recently used Base URI value.

### Identifier

Concepts and concept schemes are assigned a unique identifier upon creation using [Nano ID](https://github.com/ai/nanoid). The generated ID is appended to the Base URI to create the concept or scheme's unique URI. By default, identifiers are six randomly generated alphanumeric characters &mdash; `0-9`, `A-Z`, and `a-z`.

Identifier generation is configured under the `ident` key:

```js
// sanity.config.js
taxonomyManager({
  baseUri: 'https://example.com/',
  ident: {
    // The character set to draw identifiers from
    pattern: '0123456789',
    // The number of characters to generate (default: 6)
    length: 5,
    // Prepended to every generated identifier, for example to use
    // Wikidata style IDs like "Q27521" (default: '')
    prefix: 'Q',
    // Show the "Create Unique Identifier" button in the UI (default: false)
    regenUi: true,
  },
})
```

Every key in `ident` is optional. Setting `regenUi` to `true` keeps the identifier field visible on concepts and schemes that already have an ID, so that you can regenerate identifiers from the UI after changing any of the options above. Use this for small vocabularies, where changing individual identifiers by hand is faster than writing and running a script.

### Custom Fields

The `customConceptFields` and `customSchemeFields` keys allow you to specify additional fields for `skosConcept` and `skosConceptScheme` document types. Add new fields as an array, either with or without Sanity's `defineField()` function.

```js
// sanity.config.js
taxonomyManager({
  baseUri: 'https://example.com/',
  customConceptFields: [
    {
      name: 'sameAs',
      title: 'Same As',
      type: 'url',
      description:
        'Specify a fully qualified IRI that identifies the same concept in another vocabulary',
    },
  ],
  customSchemeFields: [
    {
      name: 'approvedBy',
      title: 'Approved By',
      type: 'object',
      fields: [
        {
          name: 'name',
          title: 'Name',
          type: 'string',
        },
        {
          name: 'date',
          title: 'Date',
          type: 'date',
        },
      ],
    },
  ],
})
```

Custom fields will appear on all Concept and Concept Scheme documents accordingly.
