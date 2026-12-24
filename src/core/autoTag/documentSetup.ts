/**
 * #### Document Setup
 * What in AutoTag's setup stops a document's search (#304), for the details of
 * the footer's "AutoTag configuration is not available" (`./documentFooter`).
 * The rules are the scheme panel's (`./readiness`), and so are the words
 * (`./runText`): an author can't fix any of these, but can tell someone who
 * can.
 *
 * Pure.
 */

import {sentenceOf} from './errorText'
import type {SchemeField} from './fields'
import {readinessReport, type ReadinessInput, type ReadinessProblem} from './readiness'
import {problemMessage} from './runText'

/** Messages that open from a line's icon. */
export type FooterDetails = {title: string; text: string}[]

/**
 * What a search would be spent on for nothing. Not embeddings that are
 * updating, which is brief (Andy), nor settings that can't be read (D17).
 */
const STOPS: ReadonlySet<ReadinessProblem> = new Set([
  'embeddings-off',
  'embeddings-error',
  'types-not-projected',
  'concepts-not-projected',
])

/**
 * #### Document Setup: why its type can't be searched for, or none.
 *
 * @param input.coverage - the document's type's, and `skosConcept`'s
 * @param input.fields - the document's type's fields on the scheme
 */
export function documentSetup(
  input: Pick<ReadinessInput, 'settings' | 'coverage'> & {fields: readonly SchemeField[]},
): FooterDetails {
  const report = readinessReport({...input, projectedFields: new Map(), concepts: []})
  return report.problems
    .filter((problem) => STOPS.has(problem))
    .map((problem) => {
      const {title = '', text} = problemMessage(problem, report)
      return {title, text}
    })
}

/** #### Scheme Unread: the scheme or its calibration couldn't be read. */
export const schemeUnread = (error: unknown): FooterDetails => [
  {title: 'The concept scheme couldn’t be read.', text: sentenceOf(error)},
]
