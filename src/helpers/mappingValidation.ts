import {DocumentId, getPublishedId} from '@sanity/id-utils'
import type {SanityClient} from 'sanity'

import {
  checkMappings,
  mappedUris,
  type MappingProblem,
  sameSchemeProblems,
  schemeMatesBuilder,
  type SchemeMate,
} from '../core/mappingChecks'

type Document = {_id: string; [field: string]: unknown} | undefined
type Context = {getClient: (options: {apiVersion: string}) => SanityClient}

/** Studio's "nothing wrong" is `true`, not an empty list. */
const reported = (problems: MappingProblem[]) => (problems.length > 0 ? problems : true)

/** Mappings that SKOS says contradict each other. */
export const mappingErrors = (document: Document) => reported(checkMappings(document ?? {}).errors)

/** Mappings that are allowed, but probably a mistake. */
export const mappingWarnings = (document: Document) =>
  reported(checkMappings(document ?? {}).warnings)

/**
 * Mappings to a concept in the same scheme. One query for the whole concept,
 * and none when it has no mappings, which is most concepts.
 */
export async function sameSchemeWarnings(document: Document, {getClient}: Context) {
  const uris = mappedUris(document ?? {})
  if (!document || uris.length === 0) return true
  try {
    const mates = await getClient({apiVersion: '2025-06-10'})
      .withConfig({perspective: 'drafts'})
      .fetch<SchemeMate[]>(schemeMatesBuilder(), {
        self: getPublishedId(DocumentId(document._id)),
        uris,
      })
    return reported(sameSchemeProblems(document, mates))
  } catch {
    // Studio reports a check that throws as an error, which would block
    // publishing over what is only a warning.
    return true
  }
}
