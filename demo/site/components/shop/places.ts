/** The ids that a blank and its options' heading have, on the server and in the browser. */
export const blankId = (question: string) => `blank-${question}`
export const ASK_ID = 'ask'

/**
 * The word just sent from the box, until its blank is filled. Kept outside the page, because
 * filling one redirects, and that draws the page again. Empty on any address opened directly.
 */
export const sent = {word: ''}
