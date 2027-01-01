/**
 * #### Mapping properties
 * SKOS's five links from a concept to one in another vocabulary, in the order
 * the form shows them. Each is stored under its SKOS name, as a list of URIs.
 *
 * `broadMatch` and `narrowMatch` are easy to get backwards, so each description
 * says which of the two concepts is the broader one, and gives an example.
 */
export const MAPPING_PROPERTIES = [
  {
    name: 'exactMatch',
    title: 'Exact Matches',
    description:
      'The outside concept means the same thing as this one, and either could be used in place of the other.',
  },
  {
    name: 'closeMatch',
    title: 'Close Matches',
    description:
      'The outside concept means nearly the same thing as this one, and could be used in its place for some purposes.',
  },
  {
    name: 'broadMatch',
    title: 'Broader Matches',
    description:
      'The outside concept is broader than this one. For example, if this concept is “Childhood Asthma”, “Asthma” is a broader match.',
  },
  {
    name: 'narrowMatch',
    title: 'Narrower Matches',
    description:
      'The outside concept is narrower than this one. For example, if this concept is “Asthma”, “Childhood Asthma” is a narrower match.',
  },
  {
    name: 'relatedMatch',
    title: 'Related Matches',
    description:
      'The outside concept is associated with this one, but is neither broader nor narrower, and doesn’t mean the same thing.',
  },
] as const

export const MAPPING_NAMES: readonly string[] = MAPPING_PROPERTIES.map(({name}) => name)
