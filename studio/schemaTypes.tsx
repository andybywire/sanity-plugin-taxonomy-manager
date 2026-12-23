import {defineArrayMember, defineField, defineType} from 'sanity'
import {
  ArrayHierarchyInput,
  branchFilter,
  ReferenceHierarchyInput,
  schemeFilter,
} from 'sanity-plugin-taxonomy-manager'

/**
 * A sample content type for exercising the plugin in the dev studio. It carries
 * real article content — title, short description, and a portable-text body — so
 * the dataset's embeddings have something to match against, plus taxonomy
 * reference fields wired several ways:
 *
 * - `topics` / `primaryTopic` / `browseTopic` exercise the array input, the
 *   branch filter, and browse-only mode. These are field components, so they go
 *   in the `field` slot (the documented registration for the plugin's inputs).
 * - `subject` / `audience` are single-reference fields on two other schemes,
 *   "Subjects" (`effc47`) and "Audience" (`KWuXFP`), a flat scheme of top
 *   concepts only. They carried the old semantic recommendations, which Auto Tag
 *   replaces (#186).
 *
 * The plugin contributes the skosConcept / skosConceptScheme types itself, so
 * they are not declared here.
 */

/** An article's content, shared by the dev workspace and the corpus workspace. */
const contentFields = [
  defineField({name: 'title', title: 'Title', type: 'string'}),
  defineField({name: 'shortDescription', title: 'Short Description', type: 'text', rows: 3}),
  defineField({
    name: 'body',
    title: 'Body',
    type: 'array',
    of: [defineArrayMember({type: 'block'})],
  }),
]

const article = defineType({
  name: 'article',
  title: 'Article',
  type: 'document',
  fields: [
    ...contentFields,
    defineField({
      name: 'subject',
      title: 'Subject — single ref, scheme filter',
      type: 'reference',
      to: [{type: 'skosConcept'}],
      options: {filter: schemeFilter({schemeId: 'effc47'})},
      components: {field: ReferenceHierarchyInput},
    }),
    defineField({
      name: 'audience',
      title: 'Audience — single ref, flat scheme',
      type: 'reference',
      to: [{type: 'skosConcept'}],
      options: {filter: schemeFilter({schemeId: 'KWuXFP'})},
      components: {field: ReferenceHierarchyInput},
    }),
    defineField({
      name: 'topics',
      title: 'Topics — array input, scheme filter',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'reference',
          to: [
            {
              type: 'skosConcept',
            },
          ],
          options: {filter: schemeFilter({schemeId: 'f3deba'})},
        }),
      ],
      validation: (rule) => rule.required().max(2).error('At least one topic is required. Max 2.'),
      components: {field: ArrayHierarchyInput},
    }),
    defineField({
      name: 'primaryTopic',
      title: 'Primary topic — single ref input, branch filter',
      type: 'reference',
      to: [{type: 'skosConcept'}],
      options: {filter: branchFilter({schemeId: 'f3deba', branchId: '25f826'})},
      components: {field: ReferenceHierarchyInput},
    }),
    defineField({
      name: 'browseTopic',
      title: 'Browse-only topic — tree without search',
      type: 'reference',
      to: [{type: 'skosConcept'}],
      options: {filter: schemeFilter({schemeId: 'f3deba', browseOnly: true})},
      components: {field: ReferenceHierarchyInput},
    }),
  ],
})

export const schemaTypes = [article]

/**
 * The Auto Tag corpus's article (`fixtures/auto-tag-corpus`, #195), in its own
 * workspace on the private `autotag` dataset (#200). Kept apart from `dev` so a
 * full pass scores exactly the corpus, and `dev`'s fixtures and field
 * permutations stay as they are.
 *
 * `themes` is the array field on "Human Past" (`1Gy2ky`), the corpus's
 * scheme. Its `max(6)` matches the selection rules' default cap, and gives the
 * `Rule.max` reader a limit to find. It is optional, so the corpus imports
 * untagged. The dataset's embeddings projection leaves it out, so tagging an
 * article changes neither its embedding nor its fingerprint.
 */
const corpusArticle = defineType({
  name: 'article',
  title: 'Article',
  type: 'document',
  fields: [
    ...contentFields,
    defineField({
      name: 'themes',
      title: 'Themes',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'reference',
          to: [{type: 'skosConcept'}],
          // Auto Tag on, reading the article's body (#202).
          options: {filter: schemeFilter({schemeId: '1Gy2ky', autoTag: true})},
        }),
      ],
      validation: (rule) => rule.max(6),
      components: {field: ArrayHierarchyInput},
    }),
  ],
})

/**
 * The corpus's post (#296): a type with three fields AutoTag tags, so the
 * panel's 3. Tag has one with several, as Andy's Figma draws Post. `themes`
 * takes the whole scheme, capped at 3; `subject` is a single reference, "1
 * tag"; `methods` takes only the Research Methods branch (`Wn01BN`, D44), with
 * no cap of its own, so the panel's max applies. The projection embeds the
 * content fields and leaves the three out.
 */
const corpusPost = defineType({
  name: 'post',
  title: 'Post',
  type: 'document',
  fields: [
    ...contentFields,
    defineField({
      name: 'themes',
      title: 'Themes',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'reference',
          to: [{type: 'skosConcept'}],
          options: {filter: schemeFilter({schemeId: '1Gy2ky', autoTag: true})},
        }),
      ],
      validation: (rule) => rule.max(3),
      components: {field: ArrayHierarchyInput},
    }),
    defineField({
      name: 'subject',
      title: 'Subject',
      type: 'reference',
      to: [{type: 'skosConcept'}],
      options: {filter: schemeFilter({schemeId: '1Gy2ky', autoTag: true})},
      components: {field: ReferenceHierarchyInput},
    }),
    defineField({
      name: 'methods',
      title: 'Methods',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'reference',
          to: [{type: 'skosConcept'}],
          options: {
            filter: branchFilter({schemeId: '1Gy2ky', branchId: 'Wn01BN', autoTag: true}),
          },
        }),
      ],
      components: {field: ArrayHierarchyInput},
    }),
  ],
})

/**
 * The corpus's page (#296): bound to the scheme with AutoTag off, the
 * configuration error Andy's Figma draws on Page, so the panel shows a type it
 * can't tag. Embedded with the rest, so its only reason is AutoTag being off.
 */
const corpusPage = defineType({
  name: 'page',
  title: 'Page',
  type: 'document',
  fields: [
    ...contentFields,
    defineField({
      name: 'subjects',
      title: 'Subjects',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'reference',
          to: [{type: 'skosConcept'}],
          // No autoTag: the field is bound to the scheme, and AutoTag leaves it alone.
          options: {filter: schemeFilter({schemeId: '1Gy2ky'})},
        }),
      ],
      components: {field: ArrayHierarchyInput},
    }),
  ],
})

export const corpusSchemaTypes = [corpusArticle, corpusPost, corpusPage]
