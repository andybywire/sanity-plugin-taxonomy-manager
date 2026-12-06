import {describe, expect, it} from 'vitest'

import {
  DEFAULT_SELECTION_RULES,
  selectionRulesProblems,
  selectTags,
  type Candidate,
  type SelectionContext,
  type SelectionRules,
  type Tag,
} from './selection'

const candidate = (concept: string, score: number): Candidate => ({concept, score})

/** Each concept's broader concepts, written as a plain object. */
const context = (broader: Record<string, string[]> = {}): SelectionContext => ({
  broaderOf: new Map(Object.entries(broader)),
})

const rules = (overrides: Partial<SelectionRules> = {}): SelectionRules => ({
  ...DEFAULT_SELECTION_RULES,
  ...overrides,
})

/** Tags reduced to what the rules decide: which concepts, in what order, in which slot. */
const picked = (tags: Tag[]): string[] =>
  tags.map((t) => `${t.concept}:${t.slot.kind === 'band' ? `band ${t.slot.band}` : t.slot.kind}`)

describe('DEFAULT_SELECTION_RULES', () => {
  it("holds the research's values", () => {
    expect(DEFAULT_SELECTION_RULES).toEqual({
      bands: [
        {count: 3, min: 0.45},
        {count: 3, min: 0.54},
      ],
      minimum: 1,
      specificity: 'narrower-wins',
    })
  })

  it('cannot be changed by a caller', () => {
    expect(Object.isFrozen(DEFAULT_SELECTION_RULES)).toBe(true)
    expect(Object.isFrozen(DEFAULT_SELECTION_RULES.bands)).toBe(true)
    expect(Object.isFrozen(DEFAULT_SELECTION_RULES.bands[0])).toBe(true)
  })
})

describe('selectTags', () => {
  it('fills band 1 with candidates at or above its minimum, best first', () => {
    const tags = selectTags(
      [candidate('b', 0.5), candidate('a', 0.6), candidate('c', 0.45)],
      context(),
      rules(),
    )
    expect(picked(tags)).toEqual(['a:band 1', 'b:band 1', 'c:band 1'])
  })

  it("carries each tag's own score", () => {
    const [tag] = selectTags([candidate('a', 0.61)], context(), rules())
    expect(tag).toEqual({concept: 'a', score: 0.61, slot: {kind: 'band', band: 1}})
  })

  it('fills band 2 only with candidates that clear its higher minimum', () => {
    const tags = selectTags(
      [
        candidate('a', 0.7),
        candidate('b', 0.65),
        candidate('c', 0.6),
        candidate('d', 0.58),
        candidate('e', 0.5),
      ],
      context(),
      rules(),
    )
    expect(picked(tags)).toEqual(['a:band 1', 'b:band 1', 'c:band 1', 'd:band 2'])
  })

  it('stops at the first candidate that misses its slot', () => {
    const tags = selectTags(
      ['a', 'b', 'c', 'd'].map((id) => candidate(id, 0.5)),
      context(),
      rules(),
    )
    expect(picked(tags)).toEqual(['a:band 1', 'b:band 1', 'c:band 1'])
  })

  it('caps the tags at the slots the bands provide', () => {
    const tags = selectTags(
      ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => candidate(id, 0.9)),
      context(),
      rules(),
    )
    expect(picked(tags)).toEqual([
      'a:band 1',
      'b:band 1',
      'c:band 1',
      'd:band 2',
      'e:band 2',
      'f:band 2',
    ])
  })

  it('gives a document that clears no band its single best concept', () => {
    const tags = selectTags([candidate('a', 0.3), candidate('b', 0.4)], context(), rules())
    expect(picked(tags)).toEqual(['b:minimum'])
  })

  it('gives no tags with a minimum of zero when nothing clears a band', () => {
    expect(selectTags([candidate('a', 0.3)], context(), rules({minimum: 0}))).toEqual([])
  })

  it('gives no tags for no candidates', () => {
    expect(selectTags([], context(), rules())).toEqual([])
  })

  it('keeps tied candidates in the order they were given', () => {
    const ab = selectTags([candidate('a', 0.5), candidate('b', 0.5)], context(), rules())
    const ba = selectTags([candidate('b', 0.5), candidate('a', 0.5)], context(), rules())
    expect(picked(ab)).toEqual(['a:band 1', 'b:band 1'])
    expect(picked(ba)).toEqual(['b:band 1', 'a:band 1'])
  })

  it('does not reorder the candidates it was given', () => {
    const candidates = [candidate('b', 0.5), candidate('a', 0.6)]
    selectTags(candidates, context(), rules())
    expect(candidates.map((c) => c.concept)).toEqual(['b', 'a'])
  })

  it('uses the default rules when none are given', () => {
    const candidates = [candidate('a', 0.7), candidate('b', 0.5)]
    expect(selectTags(candidates, context())).toEqual(selectTags(candidates, context(), rules()))
  })

  describe('specificity: the narrower concept wins', () => {
    it('drops a broader concept when its narrower one also earned a slot, and refills from the next in line', () => {
      const tags = selectTags(
        [candidate('P', 0.7), candidate('C', 0.6), candidate('X', 0.55), candidate('Y', 0.5)],
        context({C: ['P']}),
        rules(),
      )
      expect(picked(tags)).toEqual(['C:band 1', 'X:band 1', 'Y:band 1'])
    })

    it('keeps a broader concept when its narrower one did not earn a slot on score', () => {
      const tags = selectTags(
        [candidate('P', 0.7), candidate('A', 0.65), candidate('B', 0.6), candidate('C', 0.5)],
        context({C: ['P']}),
        rules(),
      )
      expect(picked(tags)).toEqual(['P:band 1', 'A:band 1', 'B:band 1'])
    })

    it('reads every broader concept a concept has, not only the first', () => {
      const tags = selectTags(
        [candidate('P1', 0.8), candidate('P2', 0.7), candidate('C', 0.6)],
        context({C: ['P1', 'P2']}),
        rules(),
      )
      expect(picked(tags)).toEqual(['C:band 1'])
    })

    it('does not bring a dropped broader concept back on a later pass', () => {
      const tags = selectTags(
        [candidate('G', 0.9), candidate('P', 0.8), candidate('C', 0.7)],
        context({P: ['G'], C: ['P']}),
        rules(),
      )
      expect(picked(tags)).toEqual(['C:band 1'])
    })

    it('never adds the minimum tag beside a tag the document already has', () => {
      const tags = selectTags(
        [candidate('A', 0.5), candidate('P', 0.4), candidate('Z', 0.3)],
        context({A: ['P']}),
        rules({minimum: 2}),
      )
      expect(picked(tags)).toEqual(['A:band 1', 'Z:minimum'])
    })

    it("keeps a concept beside its broader one when specificity is 'off'", () => {
      const tags = selectTags(
        [candidate('P', 0.7), candidate('C', 0.6)],
        context({C: ['P']}),
        rules({specificity: 'off'}),
      )
      expect(picked(tags)).toEqual(['P:band 1', 'C:band 1'])
    })
  })

  it('refuses rules that have problems, naming them', () => {
    const falling = rules({
      bands: [
        {count: 3, min: 0.54},
        {count: 3, min: 0.45},
      ],
    })
    expect(() => selectTags([], context(), falling)).toThrow(/band-min-falls/)
  })
})

describe('selectionRulesProblems', () => {
  it('finds nothing wrong with the defaults', () => {
    expect(selectionRulesProblems(DEFAULT_SELECTION_RULES)).toEqual([])
  })

  it('reports rules with no bands', () => {
    expect(selectionRulesProblems(rules({bands: [], minimum: 0}))).toEqual([{code: 'no-bands'}])
  })

  it('reports a band without a whole, positive number of slots', () => {
    expect(
      selectionRulesProblems(
        rules({
          bands: [
            {count: 0, min: 0.45},
            {count: 1.5, min: 0.54},
          ],
          minimum: 0,
        }),
      ),
    ).toEqual([
      {code: 'band-count', band: 1},
      {code: 'band-count', band: 2},
    ])
  })

  it('reports a band minimum that is not a finite number', () => {
    expect(selectionRulesProblems(rules({bands: [{count: 3, min: Number.NaN}]}))).toEqual([
      {code: 'band-min', band: 1},
    ])
  })

  it('reports a band minimum below the one before it', () => {
    expect(
      selectionRulesProblems(
        rules({
          bands: [
            {count: 3, min: 0.54},
            {count: 3, min: 0.45},
          ],
        }),
      ),
    ).toEqual([{code: 'band-min-falls', band: 2}])
  })

  it('reports a minimum that is not a whole number of zero or more', () => {
    expect(selectionRulesProblems(rules({minimum: -1}))).toEqual([{code: 'minimum'}])
    expect(selectionRulesProblems(rules({minimum: 0.5}))).toEqual([{code: 'minimum'}])
  })

  it('reports a minimum larger than the slots the bands provide', () => {
    expect(selectionRulesProblems(rules({minimum: 7}))).toEqual([{code: 'minimum-exceeds-slots'}])
  })
})
