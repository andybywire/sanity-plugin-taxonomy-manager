import {defineArrayMember, defineField, defineType} from 'sanity'

import {Identifier, ManagementControls} from './components/inputs'
import baseIriField from './helpers/baseIriField'
import {SCHEME_TYPE_TITLE} from './schemeTypes'
import {createId} from './core/createId'
import {HierarchyIcon} from './static/HierarchyIcon'
import type {Options} from './types'

/**
 * Sanity document scheme for SKOS Concept Schemes
 */
export default function skosConceptScheme(
  baseUri?: Options['baseUri'],
  customSchemeFields: Options['customSchemeFields'] = [],
  ident?: Options['ident'],
) {
  return defineType({
    name: 'skosConceptScheme',
    title: SCHEME_TYPE_TITLE,
    type: 'document',
    icon: HierarchyIcon,
    initialValue: async (_, context) => {
      if (baseUri) return {baseIri: baseUri}
      const {getClient} = context
      const client = getClient({apiVersion: '2021-03-25'})
      const baseIri =
        (await client.fetch<string | null>(`
        *[(_type == 'skosConcept' || _type == 'skosConceptScheme') && defined(baseIri)]| order(_createdAt desc)[0].baseIri
      `)) ?? undefined
      return {
        baseIri: baseIri,
      }
    },
    fields: [
      defineField({
        name: 'title',
        title: 'Title',
        type: 'string',
        description:
          'Taxonomy schemes group concepts into defined sets, such as thesauri, classification schemes, or facets. Concepts may belong to many (or no) concept schemes, and you may create as many (or few) concept schemes as you like',
      }),
      defineField({
        name: 'description',
        title: 'Description',
        type: 'text',
        rows: 5,
        description: 'Describe the intended use of this scheme.',
      }),
      defineField({
        name: 'controls',
        title: 'Concept Management Controls',
        deprecated: {
          reason:
            'This field was used for a previous version of the plugin and is no longer needed. Remove the value to hide this field.',
        },
        type: 'boolean',
        readOnly: true,
        hidden: ({document}) => document?.controls === undefined,
        components: {
          input: ManagementControls,
        },
      }),
      ...baseIriField,
      defineField({
        name: 'schemeId',
        title: 'Identifier',
        description:
          "Generate or re-generate the identifier for this scheme according to parameters set in Taxonomy Manager plugin options. Note that this changes the scheme's URI, which is not advisable if the scheme already is use in production. Use with caution.",
        type: 'string',
        // A function, so Studio computes it for each new scheme. Called here,
        // it ran once when the schema was built, and every scheme created from
        // Studio's New document menu shared one identifier until a reload (#181).
        initialValue: () => createId(ident),
        hidden: ({document}) => !!document?.schemeId && !ident?.regenUi,
        readOnly: ({document}) => !!document?.schemeId,
        components: {
          input: (props) => <Identifier {...props} ident={ident} />,
        },
      }),
      defineField({
        name: 'topConcepts',
        title: 'Top Concepts',
        type: 'array',
        validation: (Rule) => Rule.unique(),
        of: [
          defineArrayMember({
            type: 'reference',
            to: [{type: 'skosConcept'}],
          }),
        ],
        options: {
          sortable: false,
        },
      }),
      defineField({
        name: 'concepts',
        title: 'Concepts',
        type: 'array',
        validation: (Rule) => Rule.unique(),
        of: [
          defineArrayMember({
            type: 'reference',
            to: [{type: 'skosConcept'}],
          }),
        ],
        options: {
          sortable: false,
        },
      }),
      ...customSchemeFields,
    ],
    preview: {
      select: {
        title: 'title',
      },
      prepare({title}: {title: string}) {
        return {
          title: title,
          media: HierarchyIcon,
        }
      },
    },
  })
}
