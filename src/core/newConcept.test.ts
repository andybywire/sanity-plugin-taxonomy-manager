import {describe, expect, it} from 'vitest'

import {SKOS_CONCEPT_STRENGTHEN} from './ids'
import {
  conceptPane,
  NEW_CONCEPT_TEMPLATE_ID,
  newConceptInitialValue,
  newConceptTemplate,
} from './newConcept'

describe('newConceptTemplate', () => {
  it('names the plugin’s template, with the broader term and the scheme’s base IRI', () => {
    expect(
      newConceptTemplate({
        broaderConcept: {id: 'broader-1', _originalId: 'broader-1'},
        schemeBaseIri: 'https://example.com/',
      }),
    ).toEqual({
      id: NEW_CONCEPT_TEMPLATE_ID,
      params: {broaderId: 'broader-1', broaderWeak: false, baseIri: 'https://example.com/'},
    })
  })

  // A broader term that is still a draft, or only in a release, can be
  // referenced only weakly until it is published.
  it('marks a broader term that is not published yet as weak', () => {
    const {params} = newConceptTemplate({
      broaderConcept: {id: 'broader-2', _originalId: 'drafts.broader-2'},
      schemeBaseIri: undefined,
    })

    expect(params).toEqual({broaderId: 'broader-2', broaderWeak: true})
  })

  // Template parameters are stored in `_strengthenOnPublish.template.params`,
  // which Sanity types as strings, numbers and booleans only.
  it('leaves out what it does not have, rather than storing undefined', () => {
    expect(newConceptTemplate({schemeBaseIri: undefined}).params).toEqual({})
  })
})

describe('newConceptInitialValue', () => {
  const ids = {conceptId: 'abc123', broaderKey: 'broader-key', fallbackBaseIri: undefined}

  it('starts a concept with no label, its own id, and the scheme’s base IRI', () => {
    expect(newConceptInitialValue({baseIri: 'https://example.com/'}, ids)).toEqual({
      conceptId: 'abc123',
      baseIri: 'https://example.com/',
      broader: [],
      related: [],
    })
  })

  it('files it under a published broader term with a strong reference', () => {
    expect(
      newConceptInitialValue({broaderId: 'broader-1', broaderWeak: false}, ids).broader,
    ).toEqual([{_key: 'broader-key', _ref: 'broader-1', _type: 'reference', _weak: false}])
  })

  it('files it under a broader term not yet published with a weak one, strengthened on publish', () => {
    expect(
      newConceptInitialValue({broaderId: 'broader-2', broaderWeak: true}, ids).broader,
    ).toEqual([
      {
        _key: 'broader-key',
        _ref: 'broader-2',
        _type: 'reference',
        _weak: true,
        _strengthenOnPublish: SKOS_CONCEPT_STRENGTHEN,
      },
    ])
  })

  it('falls back to the base IRI it is given when the scheme has none', () => {
    expect(
      newConceptInitialValue({}, {...ids, fallbackBaseIri: 'https://fallback.example/'}).baseIri,
    ).toBe('https://fallback.example/')
  })

  // The parameters arrive through the pane's URL, so nothing about their types
  // is guaranteed. A broader id that is not a string files nothing.
  it('ignores parameters of the wrong type', () => {
    expect(
      newConceptInitialValue(
        {broaderId: 7, baseIri: false} as unknown as Record<string, never>,
        ids,
      ),
    ).toEqual({conceptId: 'abc123', baseIri: undefined, broader: [], related: []})
  })
})

describe('conceptPane', () => {
  it('opens an existing concept by its id and type', () => {
    expect(conceptPane('concept-1')).toEqual({id: 'concept-1', params: {type: 'skosConcept'}})
  })

  // The shape Studio's own "Create new" navigates to: the template's id in the
  // pane's params, and its parameters as the pane's payload.
  it('opens a concept not yet created on its template, with the parameters as payload', () => {
    expect(
      conceptPane('new-1', {id: NEW_CONCEPT_TEMPLATE_ID, params: {broaderId: 'broader-1'}}),
    ).toEqual({
      id: 'new-1',
      params: {type: 'skosConcept', template: NEW_CONCEPT_TEMPLATE_ID},
      payload: {broaderId: 'broader-1'},
    })
  })

  it('opens a concept by its published id, whatever id it is given', () => {
    expect(conceptPane('drafts.concept-1').id).toBe('concept-1')
  })
})
