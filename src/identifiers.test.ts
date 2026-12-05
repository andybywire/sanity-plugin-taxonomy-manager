import {describe, expect, it} from 'vitest'

import skosConcept from './skosConcept'
import skosConceptScheme from './skosConceptScheme'
import type {Options} from './types'

/** The identifier field's declared initial value, from a type the plugin builds. */
function identifierInitialValue(
  type: {fields: Array<{name: string; initialValue?: unknown}>},
  name: string,
): unknown {
  const field = type.fields.find((candidate) => candidate.name === name)
  if (!field) throw new Error(`No ${name} field`)
  return field.initialValue
}

/** Ask for the initial value as Studio does for each new document. */
function resolve(initialValue: unknown): unknown {
  return typeof initialValue === 'function' ? (initialValue as () => unknown)() : initialValue
}

// The plugin builds its schema once, when the Studio loads. An initial value
// declared as `createId(ident)` was computed then, so every document created
// from Studio's own New document menu took the same identifier until the
// Studio reloaded (#181). Seen in the dev dataset: two concepts created
// seconds apart, both `xJLa4i`.
describe.each([
  ['skosConcept', 'conceptId', (ident?: Options['ident']) => skosConcept(undefined, [], ident)],
  [
    'skosConceptScheme',
    'schemeId',
    (ident?: Options['ident']) => skosConceptScheme(undefined, [], ident),
  ],
])('%s identifier', (_type, field, build) => {
  it('gives each new document its own identifier', () => {
    const initialValue = identifierInitialValue(build() as never, field)

    const ids = new Set(Array.from({length: 20}, () => resolve(initialValue)))
    expect(ids.size).toBe(20)
  })

  it('still follows the plugin’s identifier options', () => {
    const initialValue = identifierInitialValue(
      build({prefix: 'Q', length: 4, pattern: '0123456789'}) as never,
      field,
    )

    expect(resolve(initialValue)).toMatch(/^Q\d{4}$/)
  })
})
