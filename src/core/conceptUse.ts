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
 * failing both, "Untitled", as Studio says.
 *
 * The subtitle line is the preview's own subtitle when it has one, and the
 * type's title otherwise, so the list says what kind of resource each one is:
 * the same line that says an unknown type isn't in this Studio's schema.
 */
export function conceptUseRowText(
  preview: ConceptUsePreview | null | undefined,
  documentTitle: string | undefined,
  typeTitle: string,
): {title: string; subtitle: string} {
  return {
    title: preview?.title || documentTitle || 'Untitled',
    subtitle: preview?.subtitle || typeTitle,
  }
}

/**
 * #### Concept Use Unknown Type Text
 * What a usage row says about a resource whose type this Studio's schema doesn't
 * define: another Studio's type, say, in a dataset the two share.
 *
 * The usage query counts it, and the row used to be left out, so the count read
 * higher than the list (#229). Without its schema type there is no preview to
 * prepare, so the resource's own `title` from the usage query stands in, or
 * "Untitled", and the subtitle says why the row reads differently and can't be
 * opened from here.
 */
export function conceptUseUnknownTypeText(
  documentTitle: string | undefined,
  type: string,
): {title: string; subtitle: string} {
  return {
    title: documentTitle || 'Untitled',
    subtitle: `Type "${type}" isn't in this Studio's schema`,
  }
}
