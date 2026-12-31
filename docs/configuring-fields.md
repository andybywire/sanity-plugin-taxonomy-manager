# Configuring Fields

Once you have [created a taxonomy, thesaurus, or classification scheme](/creating-taxonomies), your content authors need a simple way to tag content with authorized terms. Taxonomy Manager includes two tools to streamline content tagging: reference filters and hierarchy field components. 

## Reference Filters

Taxonomy Manager includes two Reference Filter helpers to help you include whole taxonomies or individual taxonomy branches in your document schemas. 

Filters use the automatically generated **concept** or **scheme identifier** that is appended to your base URI to create the concept/scheme RDF identifier.

![Locating the concept/scheme id](_images/conceptId.png)

> [!NOTE]
> Reference filters use concept and scheme identifiers instead of a Sanity document `_id` so that a single taxonomy can be used across multiple datasets (for example `dev` and `prod`) and across multiple projects. 

### schemeFilter

- Signature: `schemeFilter({schemeId, …})`

Limits a `reference` field to any term in a SKOS Concept Scheme.

- **`schemeId`** (`string`, required) &mdash; the scheme's identifier.

Also accepts [`expanded`](#expanded), [`browseOnly`](#browseonly), and [`autoTag`](#autotag).

```js
// schemaTypes/article.ts
import {schemeFilter} from 'sanity-plugin-taxonomy-manager'

defineField({
  name: 'gradeLevel',
  title: 'Grade Level',
  type: 'reference',
  to: {type: 'skosConcept'},
  options: {
    filter: schemeFilter({schemeId: '468323'}),
    disableNew: true,
  },
}),
```

### branchFilter

- Signature: `branchFilter({schemeId, branchId, …})`

Limits a `reference` field to the descendants of a single concept in a SKOS Concept Scheme.

- **`schemeId`** (`string`, required) &mdash; the scheme's identifier.
- **`branchId`** (`string`, required) &mdash; the identifier of the concept whose children
  the field is limited to. May be a Top Concept, or any other concept that has children.

Also accepts [`expanded`](#expanded), [`browseOnly`](#browseonly), and [`autoTag`](#autotag).

```js
// schemaTypes/article.ts
import {branchFilter} from 'sanity-plugin-taxonomy-manager'

defineField({
  name: 'subject',
  title: 'Subject',
  type: 'reference',
  to: {type: 'skosConcept'},
  options: {
    filter: branchFilter({schemeId: '468323', branchId: '25f826'}),
    disableNew: true,
  },
}),
```

## Field Components

Sanity's standard field inputs do not have an affordance for visualizing a scheme's hierarchy, or for easily accessing definitions, examples, and scope notes. 

Taxonomy Manager includes two field components to allow authors to view taxonomy details in context in order to make tagging content more informed and more intuitive. 

Use with either the `schemeFilter` or `branchFilter`.

![The hierarchy field component](_images/hierarchyInputComponent.png)

### ReferenceHierarchyInput

- Slot: `components.field`
- Requires: `options.filter`

Add the component to a `reference` field by importing `ReferenceHierarchyInput` from the plugin, and including it as a `field` component:

```js
// schemaTypes/article.ts
import {ReferenceHierarchyInput} from 'sanity-plugin-taxonomy-manager'

defineField({
  name: 'topics',
  title: 'Topics',
  type: 'reference',
  to: {type: 'skosConcept'},
  options: {
    filter: branchFilter({schemeId: 'cf76c1', branchId: '1e5e6c'}),
    disableNew: true,
  },
  components: {field: ReferenceHierarchyInput},
}),
```

### ArrayHierarchyInput

- Slot: `components.field`
- Requires: `options.filter`

To include the field component for an `array` input, import `ArrayHierarchyInput` and include it as a `field` component for your array.

```js
// schemaTypes/article.ts
import {ArrayHierarchyInput} from 'sanity-plugin-taxonomy-manager'

defineField({
  name: 'habitats',
  title: 'Habitats',
  description: 'Array input component with scheme filter (scheme ids)',
  validation: (rule) => rule.max(3),
  type: 'array',
  of: [
    {
      type: 'reference',
      to: {type: 'skosConcept'},
      options: {
        filter: branchFilter({schemeId: 'cf76c1', branchId: '1e5e6c'}),
        disableNew: true,
      },
    },
  ],
  components: {field: ArrayHierarchyInput},
}),
```

> [!IMPORTANT]
> The component attaches to the _array_ field, not its reference-field members.

The component currently supports arrays from a single reference taxonomy, for which you can use either the scheme or branch filter helpers.

## Field Options

The `options.filter` key is required for reference and array fields, and must be set to use hierarchy field components. Additional configuration settings are optional.

### expanded

- Type: `boolean`
- Default: `false`

If your taxonomy includes hierarchical relationships, the tree will load "closed" by default. Loading an expanded tree can provide a better experience for Studio users when a hierarchical taxonomy is small or only has a single level. To load an open tree, add the `expanded: true` option to the `branchFilter()` or `schemeFilter()` parameters:

```js
// schemaTypes/article.ts
import {ReferenceHierarchyInput} from 'sanity-plugin-taxonomy-manager'

defineField({
  name: 'topics',
  title: 'Topics',
  type: 'reference',
  to: {type: 'skosConcept'},
  options: {
    filter: branchFilter({
      schemeId: 'cf76c1',
      branchId: '1e5e6c',
      expanded: true,
    }),
    disableNew: true,
  },
  components: {field: ReferenceHierarchyInput},
}),
```

### browseOnly

- Type: `boolean`
- Default: `false`

By default, custom inputs such as the hierarchy tree input are displayed together with Sanity's standard Search input. While this provides the greatest flexibility for Studio users, it can also lead to "shortcuts" where Studio users tend to pick the first matching keyword instead of using the hierarchy to discover the most appropriate term.

You can suppress Sanity's default search field and require the use of the hierarchy tree input on a per-field basis by adding the `browseOnly` option to the `branchFilter()` or `schemeFilter()` configuration:

```js
// schemaTypes/article.ts
import {ReferenceHierarchyInput} from 'sanity-plugin-taxonomy-manager'

defineField({
  name: 'topics',
  title: 'Topics',
  type: 'reference',
  to: {type: 'skosConcept'},
  options: {
    filter: branchFilter({
      schemeId: 'cf76c1',
      branchId: '1e5e6c',
      browseOnly: true,
    }),
    disableNew: true,
  },
  components: {field: ReferenceHierarchyInput},
}),
```

This creates an input that offers _only_ the hierarchy input option for setting the associated field.

![Field configured for hierarchy-only input](_images/hierarchyOnlyInput.png)

### autoTag

- Type: `boolean | {contentFields: string[]}`
- Default: `false`

Turns on [AutoTag](/setting-up-autotag) for the field, so it can recommend terms by matching a document's text with your concepts. AutoTag also has to be on for the plugin.

```js
filter: schemeFilter({schemeId: 'cf76c1', autoTag: true}),
```

AutoTag reads the document's `title` and `body`. To read other fields, [name them](/setting-up-autotag?id=autotag-for-a-field) in `contentFields`.
