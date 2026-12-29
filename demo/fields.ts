import {defineArrayMember, defineField, type FieldDefinition} from 'sanity'
import {
  ArrayHierarchyInput,
  branchFilter,
  ReferenceHierarchyInput,
  schemeFilter,
} from 'sanity-plugin-taxonomy-manager'

/**
 * The fields the demo packages' types share. `title`, `shortDescription` and `body` are named
 * the same everywhere because they are what's embedded (`./projection`).
 */

export const shortDescriptionField = defineField({
  name: 'shortDescription',
  title: 'Short Description',
  type: 'text',
  rows: 3,
})

export const bodyField = defineField({
  name: 'body',
  title: 'Body',
  type: 'array',
  of: [defineArrayMember({type: 'block'})],
})

/** What names a page: its title, and its address on a site. */
const titleFields = [
  defineField({name: 'title', title: 'Title', type: 'string'}),
  defineField({name: 'slug', title: 'Slug', type: 'slug', options: {source: 'title'}}),
]

/**
 * #### Page Fields
 * A page's title and slug, its tag fields, then its text. A real schema would put the text first.
 * The tags are what these packages are for, so they sit where they show without scrolling (Andy).
 */
export const pageFields = (...tagFields: FieldDefinition[]) => [
  ...titleFields,
  ...tagFields,
  shortDescriptionField,
  bodyField,
]

export const imageField = defineField({
  name: 'image',
  title: 'Image',
  type: 'image',
  options: {hotspot: true},
  fields: [
    defineField({name: 'alt', title: 'Alternative Text', type: 'string'}),
    defineField({name: 'credit', title: 'Credit', type: 'string'}),
    // For a picture that needs them, such as one from Wikimedia Commons (`tools/photos.ts`).
    defineField({name: 'license', title: 'License', type: 'string'}),
    defineField({name: 'licenseUrl', title: 'License Link', type: 'url'}),
    defineField({name: 'sourceUrl', title: 'Source Link', type: 'url'}),
  ],
})

export const dateField = (name: string, title: string) => defineField({name, title, type: 'date'})

export const stringField = (name: string, title: string) =>
  defineField({name, title, type: 'string'})

/** A plain list of references to other content, such as a program's courses. */
export const contentReferences = (name: string, title: string, to: string) =>
  defineField({
    name,
    title,
    type: 'array',
    of: [defineArrayMember({type: 'reference', to: [{type: to}]})],
  })

/**
 * #### Exact Match Field
 * `skos:exactMatch`: the same concept in a vocabulary other systems share, by its URI. A field of
 * the demo's own, added to the plugin's concepts through `customConceptFields`.
 */
export const exactMatchField = defineField({
  name: 'exactMatch',
  title: 'Exact Match(es)',
  description:
    'The same concept in another vocabulary, by its URI, such as a MeSH descriptor. Only one that means the same thing: not one that is broader, narrower or similar.',
  type: 'array',
  of: [defineArrayMember({type: 'url'})],
  validation: (rule) => rule.unique(),
})

type AutoTagOption = boolean | {contentFields: readonly string[]}

type TagFieldOptions = {
  name: string
  title: string
  schemeId: string
  /** Only the terms beneath this concept. */
  branchId?: string
  /** On by default, reading AutoTag's own content fields, `title` and `body`. */
  autoTag?: AutoTagOption
}

const tagFilter = ({schemeId, branchId, autoTag = true}: TagFieldOptions) =>
  branchId ? branchFilter({schemeId, branchId, autoTag}) : schemeFilter({schemeId, autoTag})

/**
 * A field holding several tags, at most `max`. **Never required,** so a package's untagged state
 * is valid. AutoTag reads the limit from the validation; with none, its panel's own applies.
 */
export const tagsField = ({max, ...options}: TagFieldOptions & {max?: number}) =>
  defineField({
    name: options.name,
    title: options.title,
    type: 'array',
    of: [
      defineArrayMember({
        type: 'reference',
        to: [{type: 'skosConcept'}],
        options: {filter: tagFilter(options)},
      }),
    ],
    validation: max === undefined ? undefined : (rule) => rule.max(max),
    components: {field: ArrayHierarchyInput},
  })

/** A field holding one tag. Never required, as above. */
export const tagField = (options: TagFieldOptions) =>
  defineField({
    name: options.name,
    title: options.title,
    type: 'reference',
    to: [{type: 'skosConcept'}],
    options: {filter: tagFilter(options)},
    components: {field: ReferenceHierarchyInput},
  })
