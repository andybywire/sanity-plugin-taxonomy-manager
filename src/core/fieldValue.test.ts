import {describe, expect, it} from 'vitest'

import {
  conceptFieldReference,
  planTermToggle,
  selectedConceptIds,
  termToggleTooltip,
} from './fieldValue'
import {SKOS_CONCEPT_STRENGTHEN} from './ids'

describe('conceptFieldReference', () => {
  it('is a plain reference to a published concept', () => {
    expect(conceptFieldReference({id: 'concept-1', _originalId: 'concept-1'})).toEqual({
      _type: 'reference',
      _ref: 'concept-1',
    })
  })

  it('treats a concept with no original id as published', () => {
    expect(conceptFieldReference({id: 'concept-1'})).toEqual({
      _type: 'reference',
      _ref: 'concept-1',
    })
  })

  it('is weak and strengthened on publish when the concept is only a draft', () => {
    expect(conceptFieldReference({id: 'concept-1', _originalId: 'drafts.concept-1'})).toEqual({
      _type: 'reference',
      _ref: 'concept-1',
      _weak: true,
      _strengthenOnPublish: SKOS_CONCEPT_STRENGTHEN,
    })
  })

  it('is weak and strengthened on publish when the concept is in a release', () => {
    expect(
      conceptFieldReference({id: 'concept-1', _originalId: 'versions.rel1.concept-1'}),
    ).toEqual({
      _type: 'reference',
      _ref: 'concept-1',
      _weak: true,
      _strengthenOnPublish: SKOS_CONCEPT_STRENGTHEN,
    })
  })
})

const biology = {id: 'c-bio', _originalId: 'c-bio', label: 'Biology'}
const ref = (id: string, _key?: string) => ({_type: 'reference', _ref: id, ...(_key ? {_key} : {})})
const labels = new Map([
  ['c-bio', 'Biology'],
  ['c-chem', 'Chemistry'],
])

describe('selectedConceptIds', () => {
  it("is the reference field's one term, or none", () => {
    expect([...selectedConceptIds('reference', ref('c-bio'))]).toEqual(['c-bio'])
    expect(selectedConceptIds('reference', undefined).size).toBe(0)
  })

  it('is every term in an array field, once each', () => {
    const value = [ref('c-bio', 'k1'), ref('c-chem', 'k2'), ref('c-bio', 'k3')]
    expect([...selectedConceptIds('array', value)].sort()).toEqual(['c-bio', 'c-chem'])
    expect(selectedConceptIds('array', undefined).size).toBe(0)
  })
})

describe('planTermToggle', () => {
  describe('on a reference field', () => {
    it('adds a term to an empty field', () => {
      expect(
        planTermToggle({kind: 'reference', value: undefined, picked: biology, labels}),
      ).toEqual({action: 'add', reference: {_type: 'reference', _ref: 'c-bio'}, label: 'Biology'})
    })

    it('removes the term the field holds', () => {
      expect(
        planTermToggle({kind: 'reference', value: ref('c-bio'), picked: biology, labels}),
      ).toEqual({action: 'remove', paths: [], label: 'Biology'})
    })

    it('replaces another term, naming it', () => {
      expect(
        planTermToggle({kind: 'reference', value: ref('c-chem'), picked: biology, labels}),
      ).toEqual({
        action: 'replace',
        reference: {_type: 'reference', _ref: 'c-bio'},
        label: 'Biology',
        replacedLabel: 'Chemistry',
      })
    })

    it('replaces a term the tree cannot name with a null label', () => {
      expect(
        planTermToggle({kind: 'reference', value: ref('c-elsewhere'), picked: biology, labels}),
      ).toEqual(expect.objectContaining({action: 'replace', replacedLabel: null}))
    })
  })

  describe('on an array field', () => {
    it('appends a term the field does not hold', () => {
      expect(
        planTermToggle({kind: 'array', value: [ref('c-chem', 'k1')], picked: biology, labels}),
      ).toEqual({action: 'add', reference: {_type: 'reference', _ref: 'c-bio'}, label: 'Biology'})
    })

    it('removes every copy of a term it holds, by key', () => {
      const value = [ref('c-bio', 'k1'), ref('c-chem', 'k2'), ref('c-bio', 'k3')]
      expect(planTermToggle({kind: 'array', value, picked: biology, labels})).toEqual({
        action: 'remove',
        paths: [{_key: 'k3'}, {_key: 'k1'}],
        label: 'Biology',
      })
    })

    // Stored data can hold anything; a null item must neither crash the walk
    // nor shift the index paths of the items after it.
    it('steps over null items without losing positions', () => {
      const value = [null, ref('c-bio')]
      expect(selectedConceptIds('array', value)).toEqual(new Set(['c-bio']))
      expect(planTermToggle({kind: 'array', value, picked: biology, labels})).toEqual(
        expect.objectContaining({action: 'remove', paths: [1]}),
      )
    })

    // Index paths shift as items go, so unkeyed copies are removed last first.
    it('falls back to indexes for unkeyed copies, last first', () => {
      const value = [ref('c-bio'), ref('c-chem', 'k2'), ref('c-bio')]
      expect(planTermToggle({kind: 'array', value, picked: biology, labels})).toEqual(
        expect.objectContaining({action: 'remove', paths: [2, 0]}),
      )
    })
  })
})

describe('termToggleTooltip', () => {
  const base = {conceptId: 'c-bio', label: 'Biology', labels}

  it('offers to remove a term the field holds', () => {
    expect(termToggleTooltip({...base, kind: 'array', selectedIds: new Set(['c-bio'])})).toBe(
      'Remove "Biology"',
    )
    expect(termToggleTooltip({...base, kind: 'reference', selectedIds: new Set(['c-bio'])})).toBe(
      'Remove "Biology"',
    )
  })

  it('offers to add a term to an array, or to an empty reference field', () => {
    expect(termToggleTooltip({...base, kind: 'array', selectedIds: new Set(['c-chem'])})).toBe(
      'Add "Biology"',
    )
    expect(termToggleTooltip({...base, kind: 'reference', selectedIds: new Set()})).toBe(
      'Add "Biology"',
    )
  })

  it('offers to replace the term a reference field holds', () => {
    expect(termToggleTooltip({...base, kind: 'reference', selectedIds: new Set(['c-chem'])})).toBe(
      'Replace "Chemistry" with "Biology"',
    )
  })

  it('names a replaced term it cannot find generically', () => {
    expect(
      termToggleTooltip({...base, kind: 'reference', selectedIds: new Set(['c-elsewhere'])}),
    ).toBe('Replace the current term with "Biology"')
  })
})
