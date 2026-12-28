import {sentenceParams, type Sentence} from '../../lib/sentence.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Question} from '../../settings.ts'

export {collectionPath, guidePath, productPath, termPath} from '../../lib/shop-jsonld.ts'

/** #### Sentence Href: a sentence's address, with a blank open, something typed, or the
 * word that filled it. */
export const sentenceHref = (
  sentence: Sentence,
  view: View,
  {open, find, said, all}: {open?: Question; find?: string; said?: string; all?: boolean} = {},
): string =>
  viewHref('/', view, {
    ...sentenceParams(sentence),
    ...(open ? {open} : {}),
    ...(find ? {find} : {}),
    ...(said ? {said} : {}),
    ...(all ? {all: 'on'} : {}),
  })
