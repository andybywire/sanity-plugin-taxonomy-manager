# Getting Started

[filename](_includes/shields.md ':include')

## Installation

> [!NOTE]
> Compatible with **Sanity Studio v6.9.2 and later — including Studio v7** (React 19.2+, Node 22.12+). For Sanity Studio v5, use plugin `5.x`.

In your Sanity project folder, install with your package manager of choice:

```sh
npm install sanity-plugin-taxonomy-manager
```
or
```sh
pnpm add sanity-plugin-taxonomy-manager
```
or
```sh
yarn add sanity-plugin-taxonomy-manager
```

## Configuration

Add `taxonomyManager()` to the plugins array of your [project configuration](https://www.sanity.io/docs/configuration#51515480034b). This will make the Taxonomy Manager Tool available in your studio workspace.

```js
// sanity.config.ts
import {defineConfig} from 'sanity'
import {taxonomyManager} from 'sanity-plugin-taxonomy-manager'

export default defineConfig({
  // ...
  plugins: [
    taxonomyManager(),
  ],
})
```

The plugin adds `skosConcept` and `skosConceptScheme` document types to your studio. If you display all documents by default, you can use a filter on `documentTypeListItems` in the [structure tool configuration](https://www.sanity.io/docs/structure-tool-api) to exclude taxonomy manager document types from your main document view.

```js
// sanity.config.ts
import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {taxonomyManager} from 'sanity-plugin-taxonomy-manager'

export default defineConfig({
  // ...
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
})
```

Once installed you'll see a new "Taxonomy" tab in your Studio workspace and views for Taxonomy Manager's Concept Scheme and Concept document types. Go to [Creating Taxonomies](/creating-taxonomies) to get started building your first vocabulary. 

![taxonomy manager plugin installed](_images/taxonomyManagerInstalled.png)

## Options

`taxonomyManager()` takes an optional configuration object. Every key is optional.

### baseUri

- Type: `string`
- Default: none &mdash; new concepts and schemes pre-populate from the most recently used Base URI

Sets a default URI (Uniform Resource Identifier) for new concepts and concept schemes. Unique identifiers allow for the clear and unambiguous identification of concepts across namespaces, for example between `https://shipparts.com/vocab/Bow` and `https://wrappingsupplies.com/vocab/Bow`. The base URI of these concepts is `https://shipparts.com/vocab/` and `https://wrappingsupplies.com/vocab/`, respectively.

- In most cases, it makes sense for your base URI to be a directory or subdirectory of your website.
- In all cases, the URI you choose should be in a domain that you control.
- End your base URI with `/` or `#`. The identifier is added directly after it, so `https://example.com/vocab` and `a1B2c3` would make `https://example.com/vocaba1B2c3`.
- Give your vocabulary a path of its own, such as `https://example.com/vocab/`, rather than your site's root, where its concepts could be confused with your web pages.

```js
// sanity.config.ts
taxonomyManager({
  baseUri: 'https://example.com/vocab/',
})
```

### ident

- Type: `object`
- Default: `{}`

Controls how unique identifiers are generated. Concepts and concept schemes are assigned an identifier upon creation using [Nano ID](https://github.com/ai/nanoid), which is appended to the Base URI to form the concept or scheme's unique URI.

- **`pattern`** (`string`) &mdash; the character set to draw identifiers from. Default: `0-9`, `A-Z`, `a-z`.
- **`length`** (`number`) &mdash; how many characters to generate. Default: `6`.
- **`prefix`** (`string`) &mdash; prepended to every generated identifier, for example `C` to produce identifiers like `Ck7m2x9pf`. Default: `''`.
- **`regenUi`** (`boolean`) &mdash; keeps the identifier generation field visible on concepts and schemes that already have an ID, so identifiers can be regenerated from the UI. Default: `false`.

```js
// sanity.config.ts
taxonomyManager({
  ident: {
    pattern: '23456789abcdefghjkmnpqrstuvwxyz',
    length: 8,
    prefix: 'C',
    regenUi: true,
  },
})
```

This pattern leaves out characters that are easy to confuse, such as `0` and `o`.

> [!WARNING]
> Identifiers are random, and Taxonomy Manager doesn't check that each one is unique, so leave plenty of room. Five digits allow only 100,000 identifiers, which gives a vocabulary of 372 concepts about a 50% chance that two of them match. With the default settings, the chance at 1,000 concepts is about 1 in 100,000. If you shorten the pattern, increase the length.

Use `regenUi` for small vocabularies, where changing individual identifiers by hand is faster than writing and running a script.

> [!WARNING]
> Regenerating an identifier changes the concept's URI, which is not advisable if the concept is already in use in production. Use with caution.

### optionalFields

- Type: `object`
- Default: `{}`

Turns on built-in fields that not everyone needs. Until you turn them on, each of these fields appears only on concepts where it already holds a value, for example from an import.

- **`mapping`** (`boolean`) &mdash; shows the five SKOS mapping properties on every concept, for linking to matching concepts in other vocabularies: `exactMatch`, `closeMatch`, `broadMatch`, `narrowMatch`, and `relatedMatch`. Default: `false`.

```js
// sanity.config.ts
taxonomyManager({
  optionalFields: {
    mapping: true,
  },
})
```

See [Mapping Properties](/creating-taxonomies?id=mapping-properties) for how to use them.

### customConceptFields

- Type: `FieldDefinition[]`
- Default: `[]`

Add custom fields to the `skosConcept` document type. Define them as an array, either with or without Sanity's `defineField()` function. Fields appear on every Concept document.

```js
// sanity.config.ts
taxonomyManager({
  customConceptFields: [
    {
      name: 'source',
      title: 'Source',
      type: 'string',
      description: 'Where this term or its definition comes from',
    },
  ],
})
```

To link a concept to the same one in another vocabulary, use the built-in `exactMatch` field rather than a custom field. It's one of the [optional fields](/getting-started?id=optionalfields).

### customSchemeFields

- Type: `FieldDefinition[]`
- Default: `[]`

Add custom fields to the `skosConceptScheme` document type. Define them as an array, either with or without Sanity's `defineField()` function. Fields appear on every Concept Scheme document.

```js
// sanity.config.ts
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

### autoTag

- Type: `boolean | object`
- Default: `false`

Turns on AutoTag, which recommends terms by matching your content with your concepts. It uses Sanity's dataset embeddings, and also has to be turned on for each field.

```js
// sanity.config.ts
taxonomyManager({
  autoTag: true,
})
```

See [AutoTag Setup](/setting-up-autotag) for the steps, and for its [options](/setting-up-autotag?id=options).
