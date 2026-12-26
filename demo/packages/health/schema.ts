import {defineArrayMember, defineField, defineType} from 'sanity'

import {contentReferences, dateField, pageFields, tagField, tagsField} from '../../fields'
import {health} from '../../registry'

const [{schemeId}] = health.schemes

/** On every article. Kept out of the embeddings: the same sentence would make them look alike. */
export const DEMONSTRATION_NOTICE = 'Content for demonstration purposes only.'

const article = defineType({
  name: 'healthArticle',
  title: 'Article',
  type: 'document',
  fields: [
    defineField({
      name: 'demonstrationNotice',
      title: 'Notice',
      type: 'string',
      readOnly: true,
      initialValue: DEMONSTRATION_NOTICE,
      validation: (rule) => rule.required(),
    }),
    ...pageFields(
      tagsField({name: 'topics', title: 'Topics', schemeId, max: 5}),
      tagField({name: 'primaryTopic', title: 'Primary Topic', schemeId}),
    ),
    defineField({
      name: 'audience',
      title: 'Audience',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
      options: {list: ['Adults', 'Teens', 'Parents', 'Caregivers', 'Older adults']},
    }),
    defineField({
      name: 'sources',
      title: 'Sources',
      type: 'array',
      of: [
        defineArrayMember({
          name: 'source',
          type: 'object',
          fields: [
            defineField({name: 'title', title: 'Title', type: 'string'}),
            defineField({name: 'url', title: 'URL', type: 'url'}),
          ],
        }),
      ],
    }),
    dateField('reviewedOn', 'Date Reviewed'),
    contentReferences('relatedArticles', 'Related Articles', 'healthArticle'),
  ],
  preview: {select: {title: 'title', subtitle: 'demonstrationNotice'}},
})

export const healthTypes = [article]
