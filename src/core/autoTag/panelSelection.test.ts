import {describe, expect, it} from 'vitest'

import {isTaggable, type SchemeField} from './fields'
import {
  changesOfType,
  fieldId,
  fieldLimit,
  selectedFields,
  selectionOf,
  toggleField,
  toggleType,
  typeGroups,
  typeState,
} from './panelSelection'

const field = (over: Partial<SchemeField>): SchemeField => ({
  documentType: 'article',
  documentTitle: 'Article',
  field: 'themes',
  fieldTitle: 'Themes',
  kind: 'array',
  schemeId: 's1',
  branchId: null,
  autoTag: {contentFields: ['body']},
  limit: 6,
  readOnly: false,
  ...over,
})

const ARTICLE = field({})
const POST_THEMES = field({documentType: 'post', documentTitle: 'Post', limit: 6})
const POST_TOPICS = field({
  documentType: 'post',
  documentTitle: 'Post',
  field: 'topics',
  fieldTitle: 'Topics',
  autoTag: null,
  limit: 3,
})
const POST_SUBJECT = field({
  documentType: 'post',
  documentTitle: 'Post',
  field: 'subject',
  fieldTitle: 'Subject',
  kind: 'reference',
  limit: 1,
})
const POST_MOOD = field({
  documentType: 'post',
  documentTitle: 'Post',
  field: 'mood',
  fieldTitle: 'Mood',
  limit: null,
})
const FIELDS = [ARTICLE, POST_THEMES, POST_TOPICS, POST_SUBJECT, POST_MOOD]

describe('typeGroups', () => {
  it("groups the fields by document type, in the schema's order", () => {
    expect(
      typeGroups(FIELDS).map((g) => [g.documentType, g.documentTitle, g.fields.length]),
    ).toEqual([
      ['article', 'Article', 1],
      ['post', 'Post', 4],
    ])
  })
})

describe('the selection', () => {
  it('toggles a field on and off', () => {
    const on = toggleField(selectionOf([]), POST_MOOD)
    expect(selectedFields(on, FIELDS)).toEqual([POST_MOOD])
    expect(selectedFields(toggleField(on, POST_MOOD), FIELDS)).toEqual([])
  })

  it('reads a type as all, some or none of the fields it can tag', () => {
    expect(typeState(selectionOf([ARTICLE]), FIELDS, 'article')).toBe('all')
    // Topics has AutoTag off, so it doesn't count.
    expect(typeState(selectionOf([POST_MOOD]), FIELDS, 'post')).toBe('some')
    expect(typeState(selectionOf([POST_THEMES, POST_SUBJECT, POST_MOOD]), FIELDS, 'post')).toBe(
      'all',
    )
    expect(typeState(selectionOf([]), FIELDS, 'post')).toBe('none')
  })

  it("selects every field a type can tag, or clears the type when it's all selected", () => {
    const all = toggleType(selectionOf([POST_MOOD]), FIELDS, 'post')
    expect(selectedFields(all, FIELDS)).toEqual([POST_THEMES, POST_SUBJECT, POST_MOOD])
    expect(selectedFields(toggleType(all, FIELDS, 'post'), FIELDS)).toEqual([])
  })

  it("lists the selected fields that can be tagged, in the schema's order", () => {
    const selection = selectionOf([POST_MOOD, POST_TOPICS, ARTICLE])
    expect(selectedFields(selection, FIELDS)).toEqual([ARTICLE, POST_MOOD])
  })
})

// D85: a type that publishes on edit can't be chosen where staging goes to drafts.
describe('the selection, with a narrower rule for what can be chosen', () => {
  const notMood = (f: SchemeField) => isTaggable(f) && f.field !== 'mood'

  it('reads a type, toggles it and lists its fields by that rule', () => {
    const all = selectionOf([POST_THEMES, POST_SUBJECT])
    expect(typeState(all, FIELDS, 'post', notMood)).toBe('all')
    expect(selectedFields(selectionOf([POST_THEMES, POST_MOOD]), FIELDS, notMood)).toEqual([
      POST_THEMES,
    ])
    expect([...toggleType(new Set(), FIELDS, 'post', notMood)]).toEqual(
      [POST_THEMES, POST_SUBJECT].map(fieldId),
    )
  })
})

describe('fieldLimit', () => {
  // #268, D46: a field takes the smaller of its own limit and the max.
  it("states a field's own limit when it's within the max", () => {
    expect(fieldLimit(POST_SUBJECT, 4)).toEqual({tags: 1, isDefault: false})
    expect(fieldLimit(POST_TOPICS, 4)).toEqual({tags: 3, isDefault: false})
  })

  it('states the max, as the default, for a field it caps or one with no limit', () => {
    expect(fieldLimit(ARTICLE, 4)).toEqual({tags: 4, isDefault: true})
    expect(fieldLimit(POST_MOOD, 4)).toEqual({tags: 4, isDefault: true})
    expect(fieldLimit(ARTICLE, 8)).toEqual({tags: 6, isDefault: false})
  })

  // Figma's Page row: AutoTag is off, so the max doesn't apply.
  it('has nothing to say for a field with no limit and AutoTag off', () => {
    expect(fieldLimit(field({autoTag: null, limit: null}), 4)).toBeNull()
  })
})

describe('changesOfType', () => {
  it("counts one type's documents added and edited since the last run", () => {
    const changes = {
      concepts: {added: [], edited: []},
      documents: {
        added: [
          {id: 'a1', type: 'article'},
          {id: 'p1', type: 'post'},
        ],
        edited: [
          {id: 'p2', type: 'post'},
          {id: 'p3', type: 'post'},
        ],
      },
    }
    expect(changesOfType(changes, 'post')).toEqual({added: 1, edited: 2})
    expect(changesOfType(changes, 'note')).toEqual({added: 0, edited: 0})
  })
})
