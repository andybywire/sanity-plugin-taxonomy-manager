import {sentenceParams, type Sentence} from '../../lib/sentence.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Question} from '../../settings.ts'

export {collectionPath, guidePath, productPath, termPath} from '../../lib/shop-jsonld.ts'

/** #### Sentence Href: a sentence's address, with a blank open or something typed. */
export const sentenceHref = (
  sentence: Sentence,
  view: View,
  {open, find, all}: {open?: Question; find?: string; all?: boolean} = {},
): string =>
  viewHref('/', view, {
    ...sentenceParams(sentence),
    ...(open ? {open} : {}),
    ...(find ? {find} : {}),
    ...(all ? {all: 'on'} : {}),
  })
