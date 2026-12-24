import {describe, expect, it} from 'vitest'

import {isRoleRefusal, sentenceOf} from './errorText'

/** A refused mutation, as `@sanity/client` throws it. */
const refused = (type: string) =>
  Object.assign(new Error('The mutation(s) failed: Insufficient permissions'), {
    statusCode: 403,
    details: {
      type: 'mutationError',
      description: 'The mutation(s) failed: Insufficient permissions',
      items: [{index: 0, error: {type, description: 'permission "create" required'}}],
    },
  })

describe('isRoleRefusal', () => {
  it('knows a write the role isn’t allowed, from the type Sanity gives it', () => {
    expect(isRoleRefusal(refused('insufficientPermissionsError'))).toBe(true)
    expect(
      isRoleRefusal(
        Object.assign(new Error('No.'), {details: {type: 'insufficientPermissionsError'}}),
      ),
    ).toBe(true)
  })

  // Saving again could work for any of these, so none is put down to the role.
  it.each([
    ['another mutation error', refused('documentRevisionIDDoesNotMatchError')],
    ['a 403 with no details', Object.assign(new Error('Forbidden'), {statusCode: 403})],
    ['a dropped connection', new Error('Failed to fetch')],
    ['details of another shape', Object.assign(new Error('No.'), {details: {items: [null]}})],
    ['something that isn’t an error', 'No.'],
    ['nothing', undefined],
  ])('doesn’t take %s for one', (_, error) => {
    expect(isRoleRefusal(error)).toBe(false)
  })
})

describe('sentenceOf', () => {
  it('ends an error’s message with a period, unless it has its own end', () => {
    expect(sentenceOf(new Error('Failed to fetch'))).toBe('Failed to fetch.')
    expect(sentenceOf(new Error('Over quota.'))).toBe('Over quota.')
    expect(sentenceOf(new Error('Really? '))).toBe('Really?')
    expect(sentenceOf('Refused')).toBe('Refused.')
  })
})
