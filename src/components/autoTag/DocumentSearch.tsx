import {createContext, useMemo, type ReactNode} from 'react'
import {useFormValue} from 'sanity'

import {FieldMarksContext, FieldMatchesContext} from '../../context'
import {matchChips} from '../../core/autoTag/matchChips'
import type {TaxonomyPerspective} from '../../core/ports'
import {useDocumentMatches, type FormDocument} from '../../hooks/useDocumentMatches'

type SearchedField = {
  /** The scheme document's id. */
  scheme: string
  /** Its `schemeId` field, which the fields' filters name. */
  schemeId: string
  field: string
  perspective: TaxonomyPerspective
}

/** What the footer offers and shows. Changes every second of a countdown. */
export const DocumentSearchContext = createContext<ReturnType<typeof useDocumentMatches> | null>(
  null,
)

/**
 * #### Document Search
 * AutoTag's search of one document, shared by the two parts of a field's tree
 * dialog that show it (D98): the footer, and the tree's rows, which read their
 * chips from `FieldMatchesContext` and their pins and blocks from
 * `FieldMarksContext`. These are apart from the footer's so a countdown doesn't
 * redraw the tree each second.
 *
 * Mount it around the open dialog, not the field: it reads the scheme as it
 * mounts (`useDocumentMatches`).
 */
export function DocumentSearch({children, ...searched}: SearchedField & {children: ReactNode}) {
  const document = useFormValue([]) as FormDocument | undefined
  if (!document?._id || !document._type) return children
  return (
    <Search {...searched} document={document}>
      {children}
    </Search>
  )
}

function Search({
  children,
  ...searched
}: SearchedField & {document: FormDocument; children: ReactNode}) {
  const search = useDocumentMatches(searched)
  const {matches, arrival, calibrated, marks, mark, canMark} = search
  const field = useMemo(
    () => ({chips: matchChips(matches, calibrated), arrival}),
    [matches, arrival, calibrated],
  )
  const marked = useMemo(() => ({marks, mark, canMark}), [marks, mark, canMark])
  return (
    <DocumentSearchContext.Provider value={search}>
      <FieldMarksContext.Provider value={marked}>
        <FieldMatchesContext.Provider value={field}>{children}</FieldMatchesContext.Provider>
      </FieldMarksContext.Provider>
    </DocumentSearchContext.Provider>
  )
}
