import {DocumentId, getPublishedId} from '@sanity/id-utils'

/**
 * The parts of the current document `conceptFilter` reads. Structural, so the
 * core takes no Studio types (#216); Studio's own document satisfies it.
 */
interface FilteredDocument {
  _id: string
  broader?: unknown
  related?: unknown
}

/**
 * #### Concept reference filter
 * Reference-field `options.filter` for broader/related concept fields: excludes
 * the concept itself and any concepts already chosen as broader/related, keeping
 * the two relationship sets mutually exclusive. Pure — the host calls it with
 * the current document.
 */
export function conceptFilter({document}: {document: FilteredDocument}) {
  const publishedId = getPublishedId(DocumentId(document._id))
  return {
    filter: '!(_id in $broader || _id in $related || _id == $self)',
    params: {
      self: publishedId,
      broader: Array.isArray(document?.broader)
        ? document.broader.map(({_ref}: {_ref: string}) => _ref)
        : [],
      related: Array.isArray(document?.related)
        ? document.related.map(({_ref}: {_ref: string}) => _ref)
        : [],
    },
  }
}

/**
 * #### Preferred-label lookup
 * The id of a published concept with the label `$prefLabel`, or null. The label
 * is a parameter, so that one holding a double quote or a backslash is compared
 * as it was typed. Run it with the `raw` perspective.
 */
export const prefLabelLookupBuilder = (): string =>
  `*[_type == "skosConcept" && prefLabel == $prefLabel && !(_id in path("drafts.**") || _id in path("versions.**"))][0]._id`

/**
 * #### Preferred-label uniqueness result
 * Given the id of an existing published concept that already uses a candidate
 * prefLabel (or null/undefined if none), decide the validation result. Returns
 * the error message when the match is a *different* document, otherwise `true`.
 * The fetch that finds the existing concept stays in the schema (impure).
 */
export function prefLabelUniquenessResult(
  existingConceptId: string | null | undefined,
  currentDocumentId: string | undefined,
): string | true {
  if (existingConceptId && !currentDocumentId?.includes(existingConceptId)) {
    return 'Preferred Label must be unique.'
  }
  return true
}
