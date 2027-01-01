import {defineField} from 'sanity'

import {MAPPING_NAMES, MAPPING_PROPERTIES} from '../core/mapping'
import {hiddenUntilUsed} from '../core/optionalFields'

const MAPPING_FIELDSET = 'mapping'

/** The collapsed group that holds the mapping fields. */
export const mappingFieldset = (enabled: boolean) => ({
  name: MAPPING_FIELDSET,
  title: 'Mapping Properties',

  description:
    'Links to matching concepts in different concept schemes. Concepts may be from schemes managed either in Sanity or externally (for example MeSH or Wikidata). Use the concept’s full URI.',
  options: {collapsible: true, collapsed: true},
  // An empty group still draws its heading, so it hides with its fields.
  hidden: hiddenUntilUsed(MAPPING_NAMES, enabled),
})

/** The five SKOS mapping properties, each a list of URIs. */
export const mappingFields = (enabled: boolean) =>
  MAPPING_PROPERTIES.map(({name, title, description}) =>
    defineField({
      name,
      title,
      description,
      type: 'array',
      of: [{type: 'url'}],
      fieldset: MAPPING_FIELDSET,
      hidden: hiddenUntilUsed([name], enabled),
      validation: (Rule) => Rule.unique(),
    }),
  )
