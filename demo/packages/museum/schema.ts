import {defineField, defineType} from 'sanity'

import {
  contentReferences,
  dateField,
  imageField,
  pageFields,
  stringField,
  tagsField,
} from '../../fields'
import {museum} from '../../registry'

const [{schemeId}] = museum.schemes

/**
 * An object from the Cleveland Museum of Art's open access collection. `body` is the museum's
 * description, and `shortDescription` is built from `catalog`, like a gallery label. AutoTag reads
 * it too, since many descriptions never say what the object is.
 */
const object = defineType({
  name: 'museumObject',
  title: 'Object',
  type: 'document',
  fields: [
    ...pageFields(
      tagsField({
        name: 'themes',
        title: 'Themes',
        schemeId,
        max: 5,
        autoTag: {contentFields: ['title', 'shortDescription', 'body']},
      }),
    ),
    defineField({
      name: 'catalog',
      title: 'Catalog Record',
      description: "The museum's own record, as published.",
      type: 'object',
      readOnly: true,
      options: {collapsible: true, collapsed: true},
      fields: [
        stringField('accessionNumber', 'Accession Number'),
        stringField('department', 'Department'),
        stringField('objectType', 'Type'),
        stringField('culture', 'Culture'),
        stringField('technique', 'Technique'),
        stringField('creationDate', 'Date'),
        stringField('creditLine', 'Credit Line'),
        defineField({name: 'url', title: 'Museum Page', type: 'url'}),
      ],
    }),
    imageField,
  ],
  preview: {select: {title: 'title', subtitle: 'shortDescription', media: 'image'}},
})

const exhibition = defineType({
  name: 'museumExhibition',
  title: 'Exhibition',
  type: 'document',
  fields: [
    ...pageFields(tagsField({name: 'themes', title: 'Themes', schemeId, max: 3})),
    dateField('opensOn', 'Opens'),
    dateField('closesOn', 'Closes'),
    imageField,
    contentReferences('objects', 'Objects', 'museumObject'),
  ],
  preview: {select: {title: 'title', subtitle: 'opensOn', media: 'image'}},
})

export const museumTypes = [object, exhibition]
