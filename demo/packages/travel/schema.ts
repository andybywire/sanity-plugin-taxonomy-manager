import {defineField, defineType} from 'sanity'

import {
  contentReferences,
  dateField,
  imageField,
  pageFields,
  stringField,
  tagsField,
} from '../../fields'
import {travel} from '../../registry'

const [interests, practices] = travel.schemes

const guide = defineType({
  name: 'travelGuide',
  title: 'Guide',
  type: 'document',
  fields: [
    ...pageFields(
      tagsField({name: 'interests', title: 'Interests', schemeId: interests.schemeId, max: 4}),
      tagsField({name: 'practices', title: 'Practices', schemeId: practices.schemeId, max: 3}),
    ),
    stringField('country', 'Country'),
    stringField('region', 'Region'),
    stringField('bestSeason', 'Best Season'),
    defineField({name: 'location', title: 'Map Location', type: 'geopoint'}),
    imageField,
    contentReferences('relatedGuides', 'Related Guides', 'travelGuide'),
  ],
  preview: {select: {title: 'title', subtitle: 'country', media: 'image'}},
})

const story = defineType({
  name: 'travelStory',
  title: 'Story',
  type: 'document',
  fields: [
    ...pageFields(
      tagsField({name: 'interests', title: 'Interests', schemeId: interests.schemeId, max: 3}),
      tagsField({name: 'practices', title: 'Practices', schemeId: practices.schemeId, max: 2}),
    ),
    stringField('author', 'Author'),
    dateField('publishedOn', 'Published On'),
    imageField,
    contentReferences('guides', 'Guides Mentioned', 'travelGuide'),
  ],
  preview: {select: {title: 'title', subtitle: 'author', media: 'image'}},
})

export const travelTypes = [guide, story]
