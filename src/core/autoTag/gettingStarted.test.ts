import {describe, expect, it} from 'vitest'

import {
  costText,
  longRunText,
  minutesFor,
  problemMessage,
  progressText,
  setupChecklist,
} from './gettingStarted'
import type {ReadinessReport} from './readiness'
import type {ConceptCounts} from './status'

const READY: ReadinessReport = {
  canRun: true,
  problems: [],
  warnings: [],
  notProjected: [],
  types: [],
  concepts: [],
}
const CONCEPTS: ConceptCounts = {
  total: 42,
  canTag: 36,
  grouping: 6,
  noDefinition: 0,
  noExample: 0,
  tooLong: 0,
}
const checklist = (
  readiness: Partial<ReadinessReport> = {},
  concepts: Partial<ConceptCounts> = {},
) => setupChecklist({readiness: {...READY, ...readiness}, concepts: {...CONCEPTS, ...concepts}})
const states = (items: {key: string; state: string}[]) =>
  Object.fromEntries(items.map((item) => [item.key, item.state]))

describe('setupChecklist', () => {
  it("lists Figma's required and recommended setup, each done when the status says so", () => {
    const {required, recommended} = checklist()
    expect(required.map((item) => item.label)).toEqual([
      'Enable dataset document embeddings',
      'Configure at least one reference field to use `autoTag`',
      'Include the tagged types and concepts in the embeddings projection',
    ])
    expect(recommended.map((item) => item.label)).toEqual([
      'Add embeddings projections',
      'Add concept definitions',
      'Add concept examples',
    ])
    expect([...required, ...recommended].every((item) => item.state === 'done')).toBe(true)
    expect([...required, ...recommended].every((item) => item.note === null)).toBe(true)
  })

  it('leaves the embeddings to do when they are off, and the fields when none has AutoTag on', () => {
    const {required} = checklist({canRun: false, problems: ['embeddings-off', 'no-fields']})
    expect(states(required)).toMatchObject({embeddings: 'todo', fields: 'todo'})
    expect(required[0].note).toMatch(/Turn embeddings on for this dataset/)
    expect(required[1].note).toMatch(/No field bound to this scheme has AutoTag on/)
  })

  // #290: a type or the concepts left out of a projection aren't embedded.
  it('leaves the projection’s coverage to do when it leaves out a tagged type or the concepts', () => {
    const {required} = checklist({
      canRun: false,
      problems: ['types-not-projected', 'concepts-not-projected'],
      notProjected: ['Article'],
    })
    expect(states(required).coverage).toBe('todo')
    expect(required[2].note).toBe(
      'The dataset’s embeddings projection leaves out Article, so its documents aren’t embedded and AutoTag can’t match them. Add it to the projection, with the fields that carry its text. The dataset’s embeddings projection leaves out concepts, so they aren’t embedded and AutoTag can’t measure a match against them. Add skosConcept to the projection, with its prefLabel, definition, scopeNote and example.',
    )
    expect(states(checklist({warnings: ['settings-unknown']}).required).coverage).toBe('unknown')
  })

  it('counts embeddings that are updating or in error as on: their own messages say what to do', () => {
    expect(states(checklist({problems: ['embeddings-updating']}).required).embeddings).toBe('done')
    expect(states(checklist({problems: ['embeddings-error']}).required).embeddings).toBe('done')
  })

  it("marks the embeddings and the projection unknown when the settings can't be read (D2)", () => {
    const {required, recommended} = checklist({warnings: ['settings-unknown']})
    expect(states(required).embeddings).toBe('unknown')
    expect(states(recommended).projection).toBe('unknown')
    expect(required[0].note).toMatch(/Your role may not be allowed to read them/)
  })

  it('leaves the projection to do without one', () => {
    const {recommended} = checklist({warnings: ['no-projection']})
    expect(states(recommended).projection).toBe('todo')
    expect(recommended[0].note).toMatch(/Every document is embedded whole/)
  })

  it('ticks definitions and examples only when every concept that can tag has one, and counts the rest', () => {
    const {recommended} = checklist({}, {noDefinition: 3, noExample: 36})
    expect(states(recommended)).toMatchObject({definitions: 'todo', examples: 'todo'})
    expect(recommended[1].note).toBe(
      '3 of 36 concepts have no definition. A short definition, the kind of thing it is and what sets it apart, improves its matches more than any setting.',
    )
    expect(recommended[2].note).toBe(
      '36 of 36 concepts have no example. A short, typical example improves its matches.',
    )
    expect(checklist({}, {noDefinition: 1, canTag: 1}).recommended[1].note).toMatch(
      /^1 of 1 concept has no definition\./,
    )
  })
})

describe('problemMessage', () => {
  it('words each problem that stops a run as notices-and-alerts.md drafts it', () => {
    expect(problemMessage('embeddings-off')).toEqual({
      kind: 'caution',
      title: 'Embeddings are off for this dataset',
      text: 'AutoTag matches with the dataset’s embeddings. Turn embeddings on for this dataset in the project’s settings, then come back.',
    })
    expect(problemMessage('embeddings-updating').title).toBe('Embeddings are updating')
    expect(
      problemMessage('types-not-projected', {notProjected: ['Article', 'Post']}),
    ).toMatchObject({
      title: 'Article and Post aren’t embedded',
      text: expect.stringMatching(
        /^The dataset’s embeddings projection leaves out Article and Post, so their documents/,
      ),
    })
    expect(problemMessage('concepts-not-projected').title).toBe('Concepts aren’t embedded')
    expect(problemMessage('embeddings-error').title).toBe('The embeddings index has an error')
    // The field rows' safeguard has no title (notices-and-alerts.md).
    expect(problemMessage('no-fields')).not.toHaveProperty('title')
  })
})

describe('the cost and how long it takes', () => {
  it('says what finding matches will use, or up to what when the estimate is a ceiling', () => {
    expect(costText({estimate: 36, documentPath: null})).toBe(
      'Finding matching tags will use 36 Semantic Search Embedding Queries.',
    )
    expect(costText({estimate: 17, documentPath: 'shortlist'})).toBe(
      'Finding matching tags will use up to 17 Semantic Search Embedding Queries.',
    )
    expect(costText({estimate: 1, documentPath: 'forward'})).toBe(
      'Finding matching tags will use 1 Semantic Search Embedding Query.',
    )
  })

  it('counts minutes at 0.3 seconds a search, rounded up (D64)', () => {
    expect(minutesFor(200)).toBe(1)
    expect(minutesFor(201)).toBe(2)
    expect(minutesFor(936)).toBe(5)
  })

  it('says a run past about a minute takes minutes, and to keep the tab open', () => {
    expect(longRunText(200)).toBeNull()
    expect(longRunText(936)).toBe(
      'This may take about 5 minutes. You can keep working anywhere in Studio while it runs. Keep this browser tab open until it finishes: closing or reloading it stops the run, and keeps what it finished up to the last minute or so.',
    )
  })

  it("counts a run's progress, with the minutes left once more than one is", () => {
    expect(progressText({spent: 22, estimate: 36}, true)).toEqual({
      count: '22 of 36 searches',
      note: 'You can leave this pane and keep working in Studio. Keep this browser tab open until it finishes: closing it keeps what the run finished up to the last minute or so.',
    })
    expect(progressText({spent: 100, estimate: 936}, true).note).toMatch(/^About 5 minutes left\. /)
    expect(progressText({spent: 2, estimate: 17}, false).count).toBe('2 of up to 17 searches')
  })
})
