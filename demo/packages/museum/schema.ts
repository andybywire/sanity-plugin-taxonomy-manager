import {defineArrayMember, defineField, defineType} from 'sanity'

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

const numberField = (name: string, title: string, description?: string) =>
  defineField({name, title, type: 'number', description})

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
        defineField({
          name: 'makers',
          title: 'Made By',
          description: "In the museum's order, as its captions name them. Many works have none.",
          type: 'array',
          of: [
            defineArrayMember({
              name: 'maker',
              title: 'Maker',
              type: 'object',
              fields: [
                stringField('name', 'Name'),
                stringField('details', 'Where and When They Lived'),
                stringField('role', 'Role'),
                stringField('qualifier', 'Qualifier'),
              ],
              preview: {select: {title: 'name', subtitle: 'details'}},
            }),
          ],
        }),
        stringField('technique', 'Technique'),
        stringField('creationDate', 'Date'),
        stringField('creditLine', 'Credit Line'),
        defineField({name: 'url', title: 'Museum Page', type: 'url'}),
        defineField({
          name: 'imageUrl',
          title: 'Picture Address',
          description: "On the museum's own servers. Nothing is uploaded.",
          type: 'url',
        }),
        numberField('imageWidth', 'Picture Width', 'In pixels.'),
        numberField('imageHeight', 'Picture Height', 'In pixels.'),
        defineField({
          name: 'imageOutline',
          title: 'Where the Work Is in Its Picture',
          description:
            'In shares of the picture, from the top left. Only where there is a backdrop around it.',
          type: 'object',
          fields: [
            numberField('x', 'Left'),
            numberField('y', 'Top'),
            numberField('width', 'Width'),
            numberField('height', 'Height'),
          ],
        }),
        numberField(
          'realHeight',
          'Real Height',
          'In meters: how tall the work is as its picture shows it. A plate seen face on is as tall as it is wide.',
        ),
        defineField({
          name: 'realHeightFrom',
          title: 'Real Height Came From',
          description: "Which of the museum's measurements.",
          type: 'string',
        }),
        defineField({
          name: 'realHeightNote',
          title: 'About the Real Height',
          description: 'Why there is none, or why it was chosen by hand.',
          type: 'string',
        }),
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
