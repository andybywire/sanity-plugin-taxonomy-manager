import {describe, expect, it} from 'vitest'

import {
  configurationPrompt,
  setupChecklist,
  setupSummary,
  type SetupItem,
  type SetupState,
} from './configuration'
import type {ReadinessReport} from './readiness'
import type {ConceptCounts, FieldStatus} from './status'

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
  noText: 0,
}
const field = (over: Partial<FieldStatus> = {}) =>
  ({
    documentType: 'article',
    documentTitle: 'Article',
    field: 'themes',
    fieldTitle: 'Themes',
    autoTag: {contentFields: ['title', 'body']},
    readOnly: false,
    warnings: [],
    ...over,
  }) as unknown as FieldStatus

type Status = Parameters<typeof setupChecklist>[0]
const status = (
  readiness: Partial<ReadinessReport> = {},
  concepts: Partial<ConceptCounts> = {},
  fields: FieldStatus[] = [field()],
): Status => ({
  readiness: {...READY, ...readiness},
  concepts: {...CONCEPTS, ...concepts},
  fields,
})
const checklist = (...args: Parameters<typeof status>) => setupChecklist(status(...args))
const all = (list: ReturnType<typeof setupChecklist>) => [...list.required, ...list.recommended]
const item = (list: ReturnType<typeof setupChecklist>, key: string) =>
  all(list).find((i) => i.key === key) as SetupItem
const labelOf = (i: SetupItem) => i.label.map((part) => part.text).join('')
const tipOf = (i: SetupItem) => i.label.find((part) => part.tip)?.tip

// #308, D97: Configuration, from Figma's "Configuration".
describe('setupChecklist', () => {
  it('lists Figma’s items in order, each done when the status says so', () => {
    const list = checklist()
    expect(list.required.map(labelOf)).toEqual([
      'Enable dataset embeddings',
      'Include tagged types and concepts in the embeddings projection',
      'Configure `autoTag` for at least one reference field',
    ])
    expect(list.recommended.map(labelOf)).toEqual([
      'Add concept definitions',
      'Add concept examples',
      'Narrow embeddings projections to focus on meaning-rich fields',
    ])
    expect(all(list).map((i) => i.state)).toEqual(Array(6).fill('done'))
  })

  it('links to Sanity’s embeddings docs, and explains every other item in a tip, done or not', () => {
    const list = checklist()
    const links = all(list).flatMap((i) => i.label.filter((part) => part.href))
    expect(links.map((part) => part.text)).toEqual(['dataset embeddings', 'embeddings projection'])
    for (const link of links) expect(link.href).toMatch(/^https:\/\/www\.sanity\.io\/docs\//)
    for (const i of all(list)) if (i.key !== 'embeddings') expect(tipOf(i)).toMatch(/\S/)
  })

  it('says which fields AutoTag is on for, or that none is', () => {
    const fields = [
      field(),
      field({documentTitle: 'Post', fieldTitle: 'Mood'}),
      field({documentTitle: 'Page', autoTag: null}),
    ]
    expect(tipOf(item(checklist({}, {}, fields), 'fields'))).toMatch(
      /^AutoTag is on for Themes \(Article\) and Mood \(Post\)\./,
    )
    const none = item(checklist({problems: ['no-fields']}, {}, []), 'fields')
    expect(none.state).toBe('todo')
    expect(tipOf(none)).toMatch(/No field bound to this scheme has AutoTag on/)
  })

  // #290: a type or the concepts left out of a projection aren't embedded.
  it('is missing a tagged type or the concepts a projection leaves out, and half narrowed', () => {
    const list = checklist({
      problems: ['types-not-projected', 'concepts-not-projected'],
      notProjected: ['Article'],
    })
    expect(item(list, 'coverage').state).toBe('todo')
    expect(tipOf(item(list, 'coverage'))).toMatch(/leaves out Article.*leaves out concepts/)
    // Completing it takes projections for both the documents and the concepts (Andy).
    expect(item(list, 'projection').state).toBe('partial')
  })

  it('has nothing embedded, or narrowed, while embeddings are off', () => {
    const list = checklist({problems: ['embeddings-off']})
    for (const key of ['embeddings', 'coverage', 'projection']) {
      expect([key, item(list, key).state]).toEqual([key, 'todo'])
    }
  })

  it('counts embeddings that are updating or in error as on: Match says what to do', () => {
    expect(item(checklist({problems: ['embeddings-updating']}), 'embeddings').state).toBe('done')
    expect(item(checklist({problems: ['embeddings-error']}), 'embeddings').state).toBe('done')
  })

  it('can’t tell what the embeddings settings decide when they can’t be read (D2)', () => {
    const list = checklist({warnings: ['settings-unknown']})
    for (const key of ['embeddings', 'coverage', 'projection']) {
      expect([key, item(list, key).state]).toEqual([key, 'unknown'])
    }
    expect(item(list, 'fields').state).toBe('done')
  })

  it('narrows the projection: empty with none, half when it embeds a tag field', () => {
    const none = item(checklist({warnings: ['no-projection']}), 'projection')
    expect(none.state).toBe('todo')
    expect(tipOf(none)).toMatch(/Every document is embedded whole/)
    const tagged = field({warnings: ['tags-embedded']})
    const half = item(checklist({}, {}, [tagged]), 'projection')
    expect(half.state).toBe('partial')
    expect(tipOf(half)).toMatch(/embeds Themes \(Article\)/)
  })

  it('counts definitions and examples: half when some concepts have one, empty when none does', () => {
    const list = checklist({}, {noDefinition: 3, noExample: 36})
    expect(item(list, 'definitions').state).toBe('partial')
    expect(tipOf(item(list, 'definitions'))).toMatch(/^3 of 36 concepts have no definition\./)
    expect(item(list, 'examples').state).toBe('todo')
    expect(tipOf(item(checklist(), 'definitions'))).toMatch(/^All 36 concepts have a definition\./)
  })

  it('leaves them to do for a scheme with no concepts to tag with', () => {
    const list = checklist({}, {total: 0, canTag: 0})
    expect(item(list, 'definitions').state).toBe('todo')
    expect(tipOf(item(list, 'definitions'))).toMatch(/no concepts to tag with yet/)
  })
})

describe('setupSummary', () => {
  it('says in words what the closed header’s icons show', () => {
    const items = (...states: SetupState[]) =>
      states.map((state) => ({key: 'embeddings', label: [], state}) as SetupItem)
    expect(setupSummary(items('done', 'done', 'partial', 'todo', 'unknown'))).toBe(
      '2 of 5 done, 1 partly done',
    )
    expect(setupSummary(items('done', 'todo'))).toBe('1 of 2 done')
  })
})

// #308, D97: works now, filled in from the scheme's state; fleshed out later (#310).
describe('configurationPrompt', () => {
  const prompt = (...args: Parameters<typeof status>) =>
    configurationPrompt({title: 'Subjects', schemeId: 'sch1', status: status(...args)})

  it('names the scheme, says what the Studio reports, and asks before changing anything', () => {
    const text = prompt()
    expect(text).toContain('“Subjects” concept scheme (schemeId "sch1")')
    expect(text).toContain('- Done: Enable dataset embeddings')
    expect(text).toMatch(/Ask me before you run a command that changes the dataset/)
    expect(text).toContain('Everything is set up.')
  })

  it('gives a step for each item left, and none for what’s done', () => {
    const text = prompt(
      {problems: ['types-not-projected'], notProjected: ['Article']},
      {noDefinition: 4},
    )
    expect(text).toContain(
      '- Missing: Include tagged types and concepts in the embeddings projection',
    )
    expect(text).toContain('- Partly done: Add concept definitions')
    expect(text).toMatch(/4 of 36 concepts have no definition/)
    expect(text).not.toMatch(/have no example/)
    expect(text).not.toContain('Everything is set up.')
  })

  it('says what a definition and an example each do, so an agent doesn’t write one twice', () => {
    const text = prompt({}, {noDefinition: 4, noExample: 9})
    expect(text).toMatch(/`definition`.*choose between concepts that could all fit a document/)
    expect(text).toMatch(/`example`.*could have come from a document about the concept/)
    expect(text).toMatch(/Don’t explain the concept, since the definition does that/)
    expect(text).toMatch(/don’t copy their sentences/)
  })

  // Tested on the demo packages: an example of advice any guide gives matched more wrong documents.
  it('has an agent keep an example to what only its concept has', () => {
    expect(prompt({}, {noExample: 9})).toMatch(
      /only this concept has.*leave out details any of my documents might mention/,
    )
  })

  it('suggests a projection of the concepts and each tagged type’s content fields, once a type', () => {
    const text = prompt({warnings: ['no-projection']}, {}, [
      field(),
      field({field: 'mood'}),
      field({documentType: 'post', autoTag: {contentFields: ['summary']}}),
      field({documentType: 'page', autoTag: null}),
    ])
    expect(text).toContain(
      `sanity datasets embeddings enable <dataset> --projection '{ _type == "skosConcept" => { prefLabel, definition, example }, _type == "article" => { title, body }, _type == "post" => { summary } }' --wait`,
    )
  })

  // The settings may be fine already: replacing a good projection would cost a refresh.
  it('has the embeddings settings checked first when the Studio couldn’t read them', () => {
    expect(prompt({warnings: ['settings-unknown']})).toMatch(
      /1\. The Studio couldn’t read the dataset’s embeddings settings, so check them first.*leave them as they are/,
    )
    expect(prompt({warnings: ['no-projection']})).not.toMatch(/check them first/)
  })

  it('names the tag fields to take out of a projection', () => {
    expect(prompt({}, {}, [field({warnings: ['tags-embedded']})])).toMatch(
      /Take these tag fields out of the projection: `themes` on `article`/,
    )
  })

  it('shows how to turn AutoTag on for a field, with the scheme’s own id', () => {
    expect(prompt({problems: ['no-fields']}, {}, [])).toContain(
      `schemeFilter({schemeId: 'sch1', autoTag: true})`,
    )
  })
})
