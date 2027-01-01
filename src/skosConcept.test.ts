import {describe, expect, it, vi} from 'vitest'

import skosConcept from './skosConcept'

type Validate = (value: string | undefined, context: unknown) => Promise<string | true>

/** The preferred label's custom check, as the schema hands it to Studio. */
function prefLabelCheck(): Validate {
  const field = skosConcept().fields.find(({name}) => name === 'prefLabel') as
    {validation?: unknown} | undefined
  let check: Validate | undefined
  const rule = {
    required: () => rule,
    custom: (validate: Validate) => {
      check = validate
      return rule
    },
  }
  ;(field?.validation as (r: typeof rule) => unknown)(rule)
  if (!check) throw new Error('prefLabel has no custom check')
  return check
}

/** A Studio context whose dataset answers every query with `found`. */
function contextFinding(found: string | null, documentId = 'drafts.concept-1') {
  const fetch = vi.fn(async (_query: string, _params?: Record<string, unknown>) => found)
  const client = {withConfig: () => ({fetch})}
  return {fetch, context: {getClient: () => client, document: {_id: documentId}}}
}

describe('the preferred label check', () => {
  // The label used to be written into the query text. A double quote ended the
  // string early, so the query failed and the concept couldn't be published; a
  // backslash was read as an escape, so a duplicate was never found.
  it.each(['Birds', '5" pipe', 'AC\\DC', '"quoted"', 'ends with \\'])(
    'sends the label %s as a parameter, never in the query text',
    async (label) => {
      const {fetch, context} = contextFinding(null)

      expect(await prefLabelCheck()(label, context)).toBe(true)

      const [query, params] = fetch.mock.calls[0]
      expect(params).toEqual({prefLabel: label})
      expect(query).toContain('prefLabel == $prefLabel')
      expect(query).not.toContain(label)
    },
  )

  it.each(['Birds', '5" pipe', 'AC\\DC'])('still refuses a duplicate of %s', async (label) => {
    const {context} = contextFinding('concept-2')

    expect(await prefLabelCheck()(label, context)).toBe('Preferred Label must be unique.')
  })

  it('lets a concept keep its own label', async () => {
    const {context} = contextFinding('concept-1')

    expect(await prefLabelCheck()('Birds', context)).toBe(true)
  })

  // A parameter without a value is an error from the API, which Studio would
  // show beside "Required". The required rule already speaks for an empty field.
  it.each([undefined, ''])('asks nothing of the dataset for an empty label', async (label) => {
    const {fetch, context} = contextFinding(null)

    expect(await prefLabelCheck()(label, context)).toBe(true)
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('the Concepts list', () => {
  // "Top Concepts" sorted by a `topConcept` field that concepts don't have:
  // schemes hold their top concepts.
  it('sorts only by fields that concepts have', () => {
    const type = skosConcept()
    const fieldNames = type.fields.map(({name}) => name)
    const sortedBy = (type.orderings ?? []).flatMap(({by}) => by.map(({field}) => field))

    expect(sortedBy.length).toBeGreaterThan(0)
    expect(fieldNames).toEqual(expect.arrayContaining(sortedBy))
  })
})
