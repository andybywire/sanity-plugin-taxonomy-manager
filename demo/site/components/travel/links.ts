import {viewHref, type View} from '../../lib/view.ts'
import {choiceParams, type Choices} from '../../lib/year.ts'

export {
  guidePath,
  PHOTOGRAPHS_PATH,
  STORIES_PATH,
  storyPath,
  termPath,
} from '../../lib/travel-jsonld.ts'

/** Which of the two questions a phone shows the answers to. A wide screen shows both. */
export type Open = 'for' | 'how'

/** #### Year Href: the year's address, with what's chosen and the word that chose it. */
export const yearHref = (
  choices: Choices,
  view: View,
  {open, find, said}: {open?: Open; find?: string; said?: string} = {},
): string =>
  viewHref('/', view, {
    ...choiceParams(choices),
    ...(open ? {open} : {}),
    ...(find ? {find} : {}),
    ...(said ? {said} : {}),
  })
