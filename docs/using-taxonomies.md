# Using Taxonomies

## Reference Filters

Taxonomy Manager includes two Reference Filter helpers to help you include whole taxonomies or individual taxonomy branches in your document schemas. The filters use the automatically generated concept/scheme ID that is appended to your base URI to create the concept/scheme RDF identifier:

![Locating the concept/scheme id](_images/conceptId.png)

### Scheme Filter

To allow a `reference` field to access any term in a SKOS Concept Scheme, use the `schemeFilter` helper. The `schemeFilter` helper takes one parameter: the RDF URI ID from the Concept Scheme you want to use, located just below the `Base URI` field. Copy the identifier that follows your Base URI and use it as the value for `schemeId` in the `schemeFilter` settings object:

```js
import {schemeFilter} from 'sanity-plugin-taxonomy-manager'

...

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

### Branch Filter

To limit a `reference` field to a particular branch in a SKOS Concept Scheme, use the `branchFilter` helper. The `branchFilter` helper takes two parameters: the RDF URI ID from the Concept Scheme you want to use and the Concept ID in that Scheme to whose children your field is limited. The Concept ID can be a Top Concept, or any other concept (with children) in your scheme:

```js
import {branchFilter} from 'sanity-plugin-taxonomy-manager'

...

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

## Tree View Input Component

The tree view input component allows your authors to view your taxonomy hierarchy and access definitions, examples, and scope notes in context. Use with either the `schemeFilter` or `branchFilter`.

![Locating the concept/scheme id](_images/hierarchyInputComponent.png)

Add the component to a `reference` field by importing `ReferenceHierarchyInput` from the plugin, and including it as a `field` component:

```js
import {ReferenceHierarchyInput} from 'sanity-plugin-taxonomy-manager'

...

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

To include the input component for an `array` input, import `ArrayHierarchyInput` and include it as a `field` component for your array.

```js
import {ArrayHierarchyInput} from 'sanity-plugin-taxonomy-manager'

...

    defineField({
      name: 'Habitats',
      title: 'Habitats',
      description: 'Array input component with scheme filter (scheme ids)',
      validation: rule => rule.max(3),
      type: 'array',
      of:[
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

The component currently supports arrays from a single reference taxonomy, for which you can use either the scheme or branch filter helpers.

### Loading the Hierarchy Tree as Open by Default

If your taxonomy includes hierarchical relationships, the tree will load "closed" by default. To load an open tree, add the `expanded: true` option to the `branchFilter()` or `schemeFilter()` parameters:

```js
import {ReferenceHierarchyInput} from 'sanity-plugin-taxonomy-manager'

...

defineField({
    name: 'topics',
    title: 'Topics',
    type: 'reference',
    to: {type: 'skosConcept'},
      options: {
        filter: branchFilter({schemeId: 'cf76c1', branchId: '1e5e6c', expanded: true}),
        disableNew: true,
      },
      components: {field: ReferenceHierarchyInput},
  }),
```

Loading an expanded tree can provide a better experience for Studio users when a hierarchical taxonomy is small or only has a single level.

### Providing Only the Hierarchy Tree Input

By default, custom inputs such as the hierarchy tree input are displayed together with Sanity's standard Search input. While this provides the greatest flexibility for Studio users, it can also lead to "shortcuts" where Studio users tend to pick the first matching keyword instead of using the hierarchy to discover the most appropriate term.

You can suppress Sanity's default search field and require the use of the hierarchy tree input on a per-field basis by adding the `browseOnly` option to the `branchFilter()` or `schemeFilter()` configuration:

```js
import {ReferenceHierarchyInput} from 'sanity-plugin-taxonomy-manager'

...

defineField({
    name: 'topics',
    title: 'Topics',
    type: 'reference',
    to: {type: 'skosConcept'},
      options: {
        filter: branchFilter({schemeId: 'cf76c1', branchId: '1e5e6c', browseOnly: true}),
        disableNew: true,
      },
      components: {field: ReferenceHierarchyInput},
  }),
```

This creates an input that offers only the hierarchy input option for setting the associated field.

![Field configured for hierarchy-only input](_images/hierarchyOnlyInput.png)

## Importing Terms

Sanity offers a CLI and several client libraries for [importing content data](https://www.sanity.io/docs/content-lake/importing-data) into the Studio. There is also an [Import Taxonomy Terms](https://www.sanity.io/recipes/import-taxonomy-terms-b46af03f) script available on Sanity Exchange for importing SKOS formatted taxonomies directly into Taxonomy Manager. The import tool assumes your taxonomy is formatted using the provided [Google Sheets template](https://docs.google.com/spreadsheets/d/1eWaO_8pOdC7QwN4umnRnniEVFECMUc1b42FA3Ea7D0c/edit?gid=1890562484#gid=1890562484). Please see the [script documentation on Sanity Exchange](https://www.sanity.io/recipes/import-taxonomy-terms-b46af03f) for details.
