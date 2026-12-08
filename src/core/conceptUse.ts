/**
 * #### Concept Use
 * What a row in a concept's usage view says about one tagged resource.
 *
 * Studio's `Preview` component used to draw these rows. Studio 7 no longer
 * publishes it, so the row reads the type's prepared preview from Studio's
 * preview store and draws it itself (#216); this is the part of that which is
 * a rule rather than a rendering.
 *
 * Pure: it reads its arguments and returns the text.
 */

/** The fields of a prepared preview the row shows. */
export interface ConceptUsePreview {
  title?: string
  subtitle?: string
}

/**
 * #### Concept Use Row Text
 * The title and subtitle a usage row shows.
 *
 * The type's own prepared preview comes first, so each resource reads the way
 * Studio shows it everywhere else. Until that is prepared, or when it prepares
 * no title, the resource's own `title` from the usage query stands in, and
 * failing both, "Untitled", as Studio says. An empty subtitle is left out.
 */
export function conceptUseRowText(
  preview: ConceptUsePreview | null | undefined,
  documentTitle: string | undefined,
): {title: string; subtitle?: string} {
  const title = preview?.title || documentTitle || 'Untitled'
  return preview?.subtitle ? {title, subtitle: preview.subtitle} : {title}
}
