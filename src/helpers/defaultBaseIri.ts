import type {SanityClient} from 'sanity'

/**
 * #### Default Base IRI
 * The base IRI a new concept takes when nothing more specific gives it one:
 * the plugin's `baseUri` option, or else the most recently used base IRI
 * among concepts and schemes.
 *
 * Shared by the concept type's own initial value (Studio's New document menu)
 * and the plugin's new-concept template (the Tree View), so both fall back the
 * same way.
 */
export async function defaultBaseIri(
  baseUri: string | undefined,
  getClient: (options: {apiVersion: string}) => SanityClient,
): Promise<string | undefined> {
  if (baseUri) return baseUri
  const client = getClient({apiVersion: '2021-03-25'})
  return (
    (await client.fetch<string | null>(`
        *[(_type == 'skosConcept' || _type == 'skosConceptScheme') && defined(baseIri)]| order(_createdAt desc)[0].baseIri
      `)) ?? undefined
  )
}
