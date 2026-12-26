import {defineType} from 'sanity'

import {pageFields, tagField, tagsField} from '../../fields'
import {branches, humanPast} from '../../registry'

const [{schemeId}] = humanPast.schemes

/**
 * Human Past, as it is on `autotag` (`studio/schemaTypes.tsx`, `corpusSchemaTypes`), under the
 * package's own type names: the same fields and limits, so results can be compared.
 */
const article = defineType({
  name: 'pastArticle',
  title: 'Article',
  type: 'document',
  fields: [...pageFields(tagsField({name: 'themes', title: 'Themes', schemeId, max: 6}))],
})

/** Three tagged fields: the whole scheme, one reference, and one branch with no limit of its own. */
const post = defineType({
  name: 'pastPost',
  title: 'Post',
  type: 'document',
  fields: [
    ...pageFields(
      tagsField({name: 'themes', title: 'Themes', schemeId, max: 3}),
      tagField({name: 'subject', title: 'Subject', schemeId}),
      tagsField({name: 'methods', title: 'Methods', schemeId, branchId: branches.pastMethods}),
    ),
  ],
})

/** Edge case: bound to the scheme with AutoTag off, so the panel shows a type it can't tag. */
const page = defineType({
  name: 'pastPage',
  title: 'Page',
  type: 'document',
  fields: [
    ...pageFields(tagsField({name: 'subjects', title: 'Subjects', schemeId, autoTag: false})),
  ],
})

export const humanPastTypes = [article, post, page]
