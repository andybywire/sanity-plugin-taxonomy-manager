import {describe, expect, it} from 'vitest'

import {
  CONCEPTS_NOT_PROJECTED,
  costText,
  longRunText,
  minutesFor,
  overLimitText,
  problemMessage,
  progressText,
  sameLevelsNote,
} from './runText'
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
    // The fields a match reads (`./query`), and no scope note (#315).
    expect(CONCEPTS_NOT_PROJECTED).toMatch(/with its prefLabel, definition and example\.$/)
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

  it('says what a run over the cap is over, and how to raise it', () => {
    expect(overLimitText(1000)).toBe(
      'AutoTag is currently limited to 1,000 searches per run. To find matches for this scheme, raise autoTag.searchCap in the Taxonomy Manager plugin options.',
    )
    expect(overLimitText(1)).toMatch(/^AutoTag is currently limited to 1 search per run\./)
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
    expect(progressText({spent: 0, estimate: 1}, true).count).toBe('0 of 1 search')
  })
})

// #320, D113.
describe('sameLevelsNote', () => {
  it('names the levels, and what does change the tags', () => {
    expect(sameLevelsNote(['acceptable', 'permissive'])).toBe(
      'Acceptable and Permissive give the same tags in this scheme, since anything looser would match by chance. To change what’s tagged, adjust the max tag count or which matches to use.',
    )
    expect(sameLevelsNote(['strict', 'acceptable', 'permissive'])).toMatch(
      /^Strict, Acceptable and Permissive give the same tags/,
    )
    expect(sameLevelsNote(['rigorous', 'strict', 'acceptable', 'permissive'])).toMatch(
      /^All four levels give the same tags/,
    )
  })

  it('says nothing where none do', () => {
    expect(sameLevelsNote([])).toBeNull()
  })
})
