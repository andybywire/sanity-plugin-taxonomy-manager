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

`taxonomyManager()` takes an optional configuration object. Every key is optional.

### baseUri

- Type: `string`
- Default: none &mdash; new concepts and schemes pre-populate from the most recently used Base URI

Sets a default URI (Uniform Resource Identifier) for new concepts and concept schemes. Unique identifiers allow for the clear and unambiguous identification of concepts across namespaces, for example between `https://shipparts.com/vocab/Bow` and `https://wrappingsupplies.com/vocab/Bow`. The base URI of these concepts is `https://shipparts.com/vocab/` and `https://wrappingsupplies.com/vocab/`, respectively.

- In most cases, it makes sense for your base URI to be a directory or subdirectory of your website.
- In all cases, the URI you choose should be in a domain that you control.

```js
// sanity.config.js
taxonomyManager({
  baseUri: 'https://example.com/',
})
```

### ident

- Type: `object`
- Default: `{}`

Controls how unique identifiers are generated. Concepts and concept schemes are assigned an identifier upon creation using [Nano ID](https://github.com/ai/nanoid), which is appended to the Base URI to form the concept or scheme's unique URI.

- **`pattern`** (`string`) &mdash; the character set to draw identifiers from. Default: `0-9`, `A-Z`, `a-z`.
- **`length`** (`number`) &mdash; how many characters to generate. Default: `6`.
- **`prefix`** (`string`) &mdash; prepended to every generated identifier, for example to produce Wikidata style IDs like `Q27521`. Default: `''`.
- **`regenUi`** (`boolean`) &mdash; keeps the identifier field visible on concepts and schemes that already have an ID, so identifiers can be regenerated from the UI. Default: `false`.

```js
// sanity.config.js
taxonomyManager({
  ident: {
    pattern: '0123456789',
    length: 5,
    prefix: 'Q',
    regenUi: true,
  },
})
```

Use `regenUi` for small vocabularies, where changing individual identifiers by hand is faster than writing and running a script.

### customConceptFields

- Type: `FieldDefinition[]`
- Default: `[]`

Additional fields to add to the `skosConcept` document type. Define them as an array, either with or without Sanity's `defineField()` function. They appear on every Concept document.

```js
// sanity.config.js
taxonomyManager({
  customConceptFields: [
    {
      name: 'sameAs',
      title: 'Same As',
      type: 'url',
      description:
        'Specify a fully qualified IRI that identifies the same concept in another vocabulary',
    },
  ],
})
```

### customSchemeFields

- Type: `FieldDefinition[]`
- Default: `[]`

Additional fields to add to the `skosConceptScheme` document type, defined the same way. They appear on every Concept Scheme document.

```js
// sanity.config.js
taxonomyManager({
  customSchemeFields: [
    {
      name: 'approvedBy',
      title: 'Approved By',
      type: 'object',
      fields: [
        {name: 'name', title: 'Name', type: 'string'},
        {name: 'date', title: 'Date', type: 'date'},
      ],
    },
  ],
})
```
