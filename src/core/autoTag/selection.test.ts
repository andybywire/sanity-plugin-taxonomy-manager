import {describe, expect, it} from 'vitest'

import {
  DEFAULT_SELECTION_OPTIONS,
  DEFAULT_SELECTION_RULES,
  fieldCap,
  isCandidateConcept,
  planField,
  selectionRulesProblems,
  selectTags,
  type Candidate,
  type FieldPlan,
  type FieldState,
  type SelectionContext,
  type SelectionOptions,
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
      topConcepts: 'leaves',
      shortlistSize: 15,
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
    const broken = rules({bands: [{count: 3, min: Number.NaN}]})
    expect(() => selectTags([], context(), broken)).toThrow(/band-min/)
  })
})

describe('selectionRulesProblems', () => {
  it('finds nothing wrong with the defaults', () => {
    expect(selectionRulesProblems(DEFAULT_SELECTION_RULES)).toEqual([])
  })

  it('reports rules with no bands', () => {
    expect(selectionRulesProblems(rules({bands: [], minimum: 0}))).toEqual([{code: 'no-bands'}])
  })

  it('reports a band without a whole number of slots, zero or more', () => {
    expect(
      selectionRulesProblems(
        rules({
          bands: [
            {count: -1, min: 0.45},
            {count: 1.5, min: 0.54},
            {count: 0, min: 0.6},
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

  // #258, D41: bands are room, so the strong band can come first.
  it('accepts bands in any order, their minimums falling or rising', () => {
    expect(
      selectionRulesProblems(
        rules({
          bands: [
            {count: 2, min: 0.54},
            {count: 1, min: 0.45},
          ],
        }),
      ),
    ).toEqual([])
  })

  it('reports a shortlist size that is not a whole number of at least one', () => {
    expect(selectionRulesProblems(rules({shortlistSize: 0}))).toEqual([{code: 'shortlist-size'}])
    expect(selectionRulesProblems(rules({shortlistSize: 2.5}))).toEqual([{code: 'shortlist-size'}])
  })

  it('reports a minimum that is not a whole number of zero or more', () => {
    expect(selectionRulesProblems(rules({minimum: -1}))).toEqual([{code: 'minimum'}])
    expect(selectionRulesProblems(rules({minimum: 0.5}))).toEqual([{code: 'minimum'}])
  })

  it('accepts a minimum larger than the slots the bands provide (#258, D41)', () => {
    expect(selectionRulesProblems(rules({minimum: 7}))).toEqual([])
  })

  it('reports slots, or a minimum, past the 12 scores records keep per document', () => {
    const many = rules({
      bands: [
        {count: 8, min: 0.45},
        {count: 5, min: 0.54},
      ],
    })
    expect(selectionRulesProblems(many)).toEqual([{code: 'beyond-stored'}])
    expect(selectionRulesProblems(rules({minimum: 13}))).toEqual([{code: 'beyond-stored'}])
  })

  describe('the max (#260, D46)', () => {
    /** D46's bands: strong, then good, each with the max's slots. */
    const eightEach = [
      {count: 8, min: 0.54},
      {count: 8, min: 0.45},
    ]

    it('tests the max, not the slots, against the scores records keep', () => {
      expect(selectionRulesProblems(rules({bands: eightEach, max: 8}))).toEqual([])
      expect(selectionRulesProblems(rules({max: 13}))).toEqual([{code: 'beyond-stored'}])
      expect(selectionRulesProblems(rules({max: 12}))).toEqual([])
    })

    it('reports a max that is not a whole number of at least one', () => {
      expect(selectionRulesProblems(rules({max: 0, minimum: 0}))).toEqual([{code: 'max'}])
      expect(selectionRulesProblems(rules({max: 2.5}))).toEqual([{code: 'max'}])
    })

    it('reports a minimum above the max', () => {
      expect(selectionRulesProblems(rules({max: 2, minimum: 3}))).toEqual([
        {code: 'minimum-exceeds-max'},
      ])
      expect(selectionRulesProblems(rules({max: 3, minimum: 3}))).toEqual([])
    })
  })
})

describe('DEFAULT_SELECTION_OPTIONS', () => {
  it('re-evaluates existing tags and tags every field', () => {
    expect(DEFAULT_SELECTION_OPTIONS).toEqual({existingTags: 'reevaluate', matches: 'every-field'})
    expect(Object.isFrozen(DEFAULT_SELECTION_OPTIONS)).toBe(true)
  })
})

/** A field's state, with no marks and no limit unless given. */
const field = (
  existing: string[] = [],
  over: Partial<Omit<FieldState, 'existing'>> = {},
): FieldState => ({existing, limit: null, ...over})

const options = (over: Partial<SelectionOptions> = {}): SelectionOptions => ({
  ...DEFAULT_SELECTION_OPTIONS,
  ...over,
})

/** A plan reduced to what the rules decide: each tag's status and slot, and each removal's reason. */
const outcome = (plan: FieldPlan) => ({
  tags: plan.tags.map(
    (t) =>
      `${t.concept}:${t.status}:${t.slot.kind === 'band' ? `band ${t.slot.band}` : t.slot.kind}`,
  ),
  removed: plan.removed.map((r) => `${r.concept}:${r.reason}${r.by ? `:${r.by}` : ''}`),
  overLimit: plan.overLimit,
})

describe('planField', () => {
  it('adds what a fresh selection picks to a field with no tags or marks', () => {
    const plan = planField(
      [
        candidate('P', 0.7),
        candidate('C', 0.6),
        candidate('X', 0.58),
        candidate('Y', 0.5),
        candidate('Z', 0.3),
      ],
      context({C: ['P']}),
      field(),
    )
    expect(outcome(plan)).toEqual({
      tags: ['C:added:band 1', 'X:added:band 1', 'Y:added:band 1'],
      removed: [],
      overLimit: false,
    })
  })

  describe('existing tags', () => {
    it('keeps an existing tag while the field has room', () => {
      const plan = planField([candidate('E', 0.2), candidate('A', 0.7)], context(), field(['E']))
      expect(outcome(plan).tags).toEqual(['E:kept:existing', 'A:added:band 1'])
    })

    it('never removes an existing tag for scoring low, and counts it toward the minimum', () => {
      const plan = planField([candidate('E', 0.1), candidate('B', 0.3)], context(), field(['E']))
      expect(outcome(plan)).toEqual({tags: ['E:kept:existing'], removed: [], overLimit: false})
    })

    it('bumps the weakest existing tags when stronger matches need the room', () => {
      const plan = planField(
        [candidate('E1', 0.3), candidate('E2', 0.2), candidate('A', 0.8)],
        context(),
        field(['E1', 'E2'], {limit: 2}),
      )
      expect(outcome(plan)).toEqual({
        tags: ['E1:kept:existing', 'A:added:band 1'],
        removed: ['E2:field-full'],
        overLimit: false,
      })
    })

    it('never bumps more tags than it adds, and reports a field already over its limit', () => {
      const plan = planField(
        [candidate('E1', 0.3), candidate('E2', 0.25), candidate('E3', 0.2), candidate('A', 0.8)],
        context(),
        field(['E1', 'E2', 'E3'], {limit: 2}),
      )
      expect(outcome(plan)).toEqual({
        tags: ['E1:kept:existing', 'E2:kept:existing', 'A:added:band 1'],
        removed: ['E3:field-full'],
        overLimit: true,
      })
    })

    it('keeps an existing tag the run has no score for, and never bumps it', () => {
      const plan = planField([candidate('A', 0.9)], context(), field(['U'], {limit: 1}))
      expect(outcome(plan).tags).toEqual(['U:kept:existing'])
      expect(plan.tags[0].score).toBeNull()
    })

    it('counts a term the field holds twice only once', () => {
      const plan = planField([candidate('E', 0.6)], context(), field(['E', 'E']))
      expect(outcome(plan).tags).toEqual(['E:kept:existing'])
    })

    it('lists kept tags in field order, then added tags best first', () => {
      const plan = planField(
        [candidate('E2', 0.2), candidate('E1', 0.3), candidate('B', 0.6), candidate('A', 0.7)],
        context(),
        field(['E2', 'E1']),
      )
      expect(outcome(plan).tags).toEqual([
        'E2:kept:existing',
        'E1:kept:existing',
        'A:added:band 1',
        'B:added:band 1',
      ])
    })

    it('takes existing tags into account for the slots candidates compete for', () => {
      // Three strong existing tags fill band 1, so a candidate at 0.5 meets band 2's 0.54.
      const plan = planField(
        [candidate('E1', 0.7), candidate('E2', 0.68), candidate('E3', 0.66), candidate('A', 0.5)],
        context(),
        field(['E1', 'E2', 'E3']),
      )
      expect(outcome(plan).tags).toEqual([
        'E1:kept:existing',
        'E2:kept:existing',
        'E3:kept:existing',
      ])
    })
  })

  describe('the narrower concept wins over existing tags', () => {
    it('replaces an existing broader tag when its narrower concept earns a place', () => {
      const plan = planField(
        [candidate('P', 0.6), candidate('C', 0.7)],
        context({C: ['P']}),
        field(['P']),
      )
      expect(outcome(plan)).toEqual({
        tags: ['C:added:band 1'],
        removed: ['P:specificity:C'],
        overLimit: false,
      })
    })

    it('removes an existing broader tag when the field also holds its narrower one, unless kept', () => {
      const candidates = [candidate('P', 0.6), candidate('C', 0.5)]
      const ctx = context({C: ['P']})
      expect(outcome(planField(candidates, ctx, field(['P', 'C'])))).toEqual({
        tags: ['C:kept:existing'],
        removed: ['P:specificity:C'],
        overLimit: false,
      })
      const kept = planField(
        candidates,
        ctx,
        field(['P', 'C']),
        DEFAULT_SELECTION_RULES,
        options({existingTags: 'keep'}),
      )
      expect(outcome(kept).tags).toEqual(['P:kept:existing', 'C:kept:existing'])
    })

    // D119: AutoTag never scores a concept that only groups others, so one tagged by hand kept every
    // narrower concept out, and took out those already there.
    it('replaces a broader tag it has no score for when a narrower concept earns a place', () => {
      const ctx = context({C: ['G']})
      expect(outcome(planField([candidate('C', 0.7)], ctx, field(['G'])))).toEqual({
        tags: ['C:added:band 1'],
        removed: ['G:specificity:C'],
        overLimit: false,
      })
      expect(outcome(planField([candidate('C', 0.2)], ctx, field(['G', 'C'])))).toEqual({
        tags: ['C:kept:existing'],
        removed: ['G:specificity:C'],
        overLimit: false,
      })
    })

    it('keeps a broader tag it has no score for otherwise', () => {
      const ctx = context({C: ['G']})
      const kept = (plan: FieldPlan) => outcome(plan).tags
      // Nothing narrower earned a place, not even as the minimum.
      expect(kept(planField([candidate('C', 0.2)], ctx, field(['G'])))).toEqual(['G:kept:existing'])
      const strong = [candidate('C', 0.7)]
      expect(kept(planField(strong, ctx, field(['G'], {pinned: new Set(['G'])})))).toEqual([
        'G:kept:pinned',
      ])
      expect(
        kept(
          planField(
            strong,
            ctx,
            field(['G']),
            DEFAULT_SELECTION_RULES,
            options({existingTags: 'keep'}),
          ),
        ),
      ).toEqual(['G:kept:existing'])
      // A narrower tag it has no score for still keeps its broader concept out.
      expect(kept(planField([candidate('G', 0.9)], ctx, field(['C'])))).toEqual(['C:kept:existing'])
    })

    it('doesn’t drop a broader tag for a narrower one that loses its own place', () => {
      // N has no room, and Y would take it. P went first, for N's sake, and Y took P's place too.
      const plan = planField(
        [candidate('X', 0.9), candidate('P', 0.8), candidate('Y', 0.7), candidate('N', 0.3)],
        context({N: ['P']}),
        field(['P', 'N'], {limit: 2}),
        rules({max: 2}),
      )
      expect(outcome(plan)).toEqual({
        tags: ['P:kept:existing', 'X:added:band 1'],
        removed: ['N:field-full'],
        overLimit: false,
      })
    })

    it('keeps its rules over any field', () => {
      let seed = 7
      const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
      const ids = Array.from({length: 8}, (_, i) => `c${i}`)
      for (let n = 0; n < 4000; n++) {
        const broader = Object.fromEntries(
          ids.map((c, i) => [
            c,
            i > 0 && random() < 0.4 ? [`c${Math.floor(random() * i)}`] : ([] as string[]),
          ]),
        )
        const beside = (a: string, b: string) => broader[a].includes(b) || broader[b].includes(a)
        const existing = ids.filter(() => random() < 0.25)
        const pinned = new Set(existing.filter(() => random() < 0.2))
        const max = 1 + Math.floor(random() * 5)
        const limit = random() < 0.5 ? 1 + Math.floor(random() * 5) : null
        const plan = planField(
          ids.filter(() => random() < 0.85).map((c) => candidate(c, random())),
          context(broader),
          field(existing, {pinned, limit}),
          rules({max, minimum: 1, bands: [0.6, 0.4].map((min) => ({count: max, min}))}),
        )
        const tags = plan.tags.map((t) => t.concept)
        const added = plan.tags.filter((t) => t.status === 'added').map((t) => t.concept)
        // Whatever took a tag's place is there, and nothing new sits beside its broader concept.
        for (const {reason, by} of plan.removed) {
          if (reason === 'specificity') expect(tags).toContain(by)
        }
        expect(added.filter((a) => tags.some((t) => beside(a, t)))).toEqual([])
        expect([...pinned].filter((p) => !tags.includes(p))).toEqual([])
        if (tags.length > existing.length) {
          expect(tags.length).toBeLessThanOrEqual(Math.min(limit ?? max, max))
        }
      }
    })

    it("keeps an existing broader tag when its narrower concept doesn't earn a place", () => {
      const plan = planField(
        [
          candidate('A', 0.9),
          candidate('B', 0.8),
          candidate('X', 0.7),
          candidate('P', 0.6),
          candidate('C', 0.5),
        ],
        context({C: ['P']}),
        field(['P']),
      )
      expect(outcome(plan).tags).toEqual([
        'P:kept:existing',
        'A:added:band 1',
        'B:added:band 1',
        'X:added:band 1',
      ])
    })
  })

  describe('pinned marks', () => {
    it('keeps a pinned tag however weak, first, and bumps others instead', () => {
      const plan = planField(
        [candidate('S', 0.1), candidate('E', 0.3), candidate('A', 0.8), candidate('B', 0.7)],
        context(),
        field(['S', 'E'], {limit: 2, pinned: new Set(['S'])}),
      )
      expect(outcome(plan)).toEqual({
        tags: ['S:kept:pinned', 'A:added:band 1'],
        removed: ['E:field-full'],
        overLimit: false,
      })
    })

    it('drops an existing tag that sits beside a pinned one', () => {
      const plan = planField(
        [candidate('S', 0.6), candidate('C', 0.5)],
        context({C: ['S']}),
        field(['S', 'C'], {pinned: new Set(['S'])}),
      )
      expect(outcome(plan)).toEqual({
        tags: ['S:kept:pinned'],
        removed: ['C:specificity:S'],
        overLimit: false,
      })
    })

    it('never proposes a concept beside a pinned tag', () => {
      const plan = planField(
        [candidate('S', 0.3), candidate('C', 0.9)],
        context({C: ['S']}),
        field(['S'], {pinned: new Set(['S'])}),
      )
      expect(outcome(plan).tags).toEqual(['S:kept:pinned'])
    })

    it('ignores a pinned mark on a term the field no longer holds', () => {
      const plan = planField([candidate('X', 0.8)], context(), field([], {pinned: new Set(['X'])}))
      expect(outcome(plan).tags).toEqual(['X:added:band 1'])
    })

    it('adds nothing when pinned tags alone fill the field, and removes nothing', () => {
      const plan = planField(
        [candidate('S1', 0.2), candidate('S2', 0.2), candidate('A', 0.9)],
        context(),
        field(['S1', 'S2'], {limit: 1, pinned: new Set(['S1', 'S2'])}),
      )
      expect(outcome(plan)).toEqual({
        tags: ['S1:kept:pinned', 'S2:kept:pinned'],
        removed: [],
        overLimit: true,
      })
    })
  })

  describe('blocked marks', () => {
    it('never proposes a blocked term, not even as the minimum tag', () => {
      const plan = planField(
        [candidate('A', 0.9), candidate('B', 0.3)],
        context(),
        field([], {blocked: new Set(['A'])}),
      )
      expect(outcome(plan).tags).toEqual(['B:added:minimum'])
    })

    // Applying a blocked term unblocks it (`./marks`), so a field
    // shouldn't hold one. If a stale mark survives, it changes nothing.
    it('ignores a stale block on a term the field holds', () => {
      const plan = planField(
        [candidate('A', 0.9)],
        context(),
        field(['A'], {blocked: new Set(['A'])}),
      )
      expect(outcome(plan).tags).toEqual(['A:kept:existing'])
    })
  })

  describe('run options', () => {
    it("keeps every existing tag with 'keep', adding only into free room", () => {
      const candidates = [candidate('E1', 0.2), candidate('E2', 0.1), candidate('A', 0.9)]
      const full = planField(
        candidates,
        context(),
        field(['E1', 'E2'], {limit: 2}),
        DEFAULT_SELECTION_RULES,
        options({existingTags: 'keep'}),
      )
      expect(outcome(full).tags).toEqual(['E1:kept:existing', 'E2:kept:existing'])
      expect(full.removed).toEqual([])

      const roomy = planField(
        candidates,
        context(),
        field(['E1', 'E2']),
        DEFAULT_SELECTION_RULES,
        options({existingTags: 'keep'}),
      )
      expect(outcome(roomy).tags).toEqual([
        'E1:kept:existing',
        'E2:kept:existing',
        'A:added:band 1',
      ])
    })

    it("adds only Strong matches with 'strong', and no minimum tag", () => {
      const strong = options({matches: 'strong'})
      const some = planField(
        [candidate('A', 0.6), candidate('B', 0.5)],
        context(),
        field(),
        DEFAULT_SELECTION_RULES,
        strong,
      )
      expect(outcome(some).tags).toEqual(['A:added:band 1'])

      const none = planField(
        [candidate('B', 0.5), candidate('C', 0.3)],
        context(),
        field(),
        DEFAULT_SELECTION_RULES,
        strong,
      )
      expect(none.tags).toEqual([])
    })

    it("fills the band slots with 'strong-and-good', but adds no minimum tag", () => {
      const strongAndGood = options({matches: 'strong-and-good'})
      const some = planField(
        [candidate('A', 0.6), candidate('B', 0.5), candidate('C', 0.3)],
        context(),
        field(),
        DEFAULT_SELECTION_RULES,
        strongAndGood,
      )
      expect(outcome(some).tags).toEqual(['A:added:band 1', 'B:added:band 1'])

      const none = planField(
        [candidate('C', 0.3)],
        context(),
        field(),
        DEFAULT_SELECTION_RULES,
        strongAndGood,
      )
      expect(none.tags).toEqual([])
    })

    it("tops a field up to the minimum with 'every-field' alone", () => {
      const candidates = [candidate('C', 0.3), candidate('D', 0.2)]
      const topUp = rules({minimum: 2})
      const plan = (matches: SelectionOptions['matches']) =>
        outcome(planField(candidates, context(), field(), topUp, options({matches}))).tags
      expect(plan('every-field')).toEqual(['C:added:minimum', 'D:added:minimum'])
      expect(plan('strong-and-good')).toEqual([])
      expect(plan('strong')).toEqual([])
    })
  })

  describe('a single-reference field (limit 1)', () => {
    const single = (existing: string[] = []) => field(existing, {limit: 1})

    it('replaces the held term with a stronger match when re-evaluating', () => {
      const plan = planField([candidate('E', 0.3), candidate('A', 0.8)], context(), single(['E']))
      expect(outcome(plan)).toEqual({
        tags: ['A:added:band 1'],
        removed: ['E:field-full'],
        overLimit: false,
      })
    })

    it("keeps the held term with 'keep'", () => {
      const plan = planField(
        [candidate('E', 0.3), candidate('A', 0.8)],
        context(),
        single(['E']),
        DEFAULT_SELECTION_RULES,
        options({existingTags: 'keep'}),
      )
      expect(outcome(plan).tags).toEqual(['E:kept:existing'])
    })

    it("replaces the held term only with a Strong match with 'strong'", () => {
      const plan = planField(
        [candidate('E', 0.3), candidate('A', 0.5)],
        context(),
        single(['E']),
        DEFAULT_SELECTION_RULES,
        options({matches: 'strong'}),
      )
      expect(outcome(plan).tags).toEqual(['E:kept:existing'])
    })

    it("tags an empty field with its best match with 'every-field' only", () => {
      const candidates = [candidate('A', 0.3)]
      expect(outcome(planField(candidates, context(), single())).tags).toEqual(['A:added:minimum'])
      expect(
        planField(
          candidates,
          context(),
          single(),
          DEFAULT_SELECTION_RULES,
          options({matches: 'strong'}),
        ).tags,
      ).toEqual([])
      expect(
        planField(
          candidates,
          context(),
          single(),
          DEFAULT_SELECTION_RULES,
          options({matches: 'strong-and-good'}),
        ).tags,
      ).toEqual([])
    })
  })

  it('refuses a limit that is not a whole number of at least one', () => {
    expect(() => planField([], context(), field([], {limit: 0}))).toThrow(RangeError)
    expect(() => planField([], context(), field([], {limit: 1.5}))).toThrow(RangeError)
  })
})

describe('isCandidateConcept', () => {
  const concept = (top: boolean, hasNarrower: boolean) => ({top, hasNarrower})

  it("by default ('leaves'), leaves out a top concept with narrower concepts, and only that", () => {
    expect(isCandidateConcept(concept(true, true), rules())).toBe(false)
    expect(isCandidateConcept(concept(true, false), rules())).toBe(true)
    expect(isCandidateConcept(concept(false, true), rules())).toBe(true)
  })

  it("leaves out every top concept with 'never', the research's rule", () => {
    expect(isCandidateConcept(concept(true, false), rules({topConcepts: 'never'}))).toBe(false)
    expect(isCandidateConcept(concept(false, false), rules({topConcepts: 'never'}))).toBe(true)
  })

  it("leaves out no concept with 'always'", () => {
    expect(isCandidateConcept(concept(true, true), rules({topConcepts: 'always'}))).toBe(true)
  })
})

// #258, D41: strong, good and minimum as totals per field, filled strong first.
describe('filling by room', () => {
  /** Two strong slots, then one good one: D41's controls at strong 2, good 1. */
  const strongFirst = (over: Partial<SelectionRules> = {}) =>
    rules({
      bands: [
        {count: 2, min: 0.54},
        {count: 1, min: 0.45},
      ],
      minimum: 0,
      ...over,
    })
  const plan = (
    candidates: Candidate[],
    state: FieldState = field(),
    over: Partial<SelectionRules> = {},
    opts: Partial<SelectionOptions> = {},
  ) => outcome(planField(candidates, context(), state, strongFirst(over), options(opts)))

  it('gives each candidate the first band with room whose minimum it clears', () => {
    // One strong match and two good: the strong slot, then the good one; the second good has none.
    expect(plan([candidate('S', 0.7), candidate('G1', 0.5), candidate('G2', 0.48)]).tags).toEqual([
      'S:added:band 1',
      'G1:added:band 2',
    ])
  })

  it('lets a strong match take a good slot once the strong slots are full', () => {
    expect(plan([candidate('S1', 0.7), candidate('S2', 0.65), candidate('S3', 0.6)]).tags).toEqual([
      'S1:added:band 1',
      'S2:added:band 1',
      'S3:added:band 2',
    ])
  })

  it('counts kept tags toward the targets first, by their own scores', () => {
    const kept = plan(
      [candidate('E', 0.6), candidate('S', 0.7), candidate('G', 0.5), candidate('G2', 0.47)],
      field(['E']),
      {},
      {existingTags: 'keep'},
    )
    // E is strong, so it holds a strong slot: S takes the other, and G the good one.
    expect(kept.tags).toEqual(['E:kept:existing', 'S:added:band 1', 'G:added:band 2'])
  })

  it('replaces an existing tag past the targets only with a better-scoring match', () => {
    const one = {bands: [{count: 1, min: 0.54}]}
    expect(plan([candidate('E', 0.3), candidate('A', 0.7)], field(['E']), one)).toEqual({
      tags: ['A:added:band 1'],
      removed: ['E:replaced'],
      overLimit: false,
    })
    // With nothing to take their place, both stay, past the target.
    expect(
      plan([candidate('E1', 0.3), candidate('E2', 0.2)], field(['E1', 'E2']), one).tags,
    ).toEqual(['E1:kept:existing', 'E2:kept:existing'])
  })

  it('never replaces more existing tags than it adds', () => {
    const one = {bands: [{count: 1, min: 0.54}]}
    expect(
      plan(
        [candidate('E1', 0.3), candidate('E2', 0.2), candidate('A', 0.7)],
        field(['E1', 'E2']),
        one,
      ),
    ).toEqual({
      tags: ['E1:kept:existing', 'A:added:band 1'],
      removed: ['E2:replaced'],
      overLimit: false,
    })
  })

  it('never replaces a pinned tag: it holds its room first', () => {
    const one = {bands: [{count: 1, min: 0.54}]}
    expect(
      plan([candidate('E', 0.3), candidate('A', 0.7)], field(['E'], {pinned: new Set(['E'])}), one),
    ).toEqual({tags: ['E:kept:pinned'], removed: [], overLimit: false})
  })

  it('tops a field up to a minimum above its slots, within the field limit', () => {
    const one = {bands: [{count: 1, min: 0.54}], minimum: 2}
    expect(
      plan([candidate('S', 0.7), candidate('W1', 0.2), candidate('W2', 0.1)], field(), one).tags,
    ).toEqual(['S:added:band 1', 'W1:added:minimum'])
    expect(
      plan([candidate('S', 0.7), candidate('W1', 0.2)], field([], {limit: 1}), one).tags,
    ).toEqual(['S:added:band 1'])
  })

  it('takes nothing for a band with no slots', () => {
    const goodOnly = {
      bands: [
        {count: 0, min: 0.54},
        {count: 2, min: 0.45},
      ],
    }
    expect(plan([candidate('S', 0.7), candidate('G', 0.5)], field(), goodOnly).tags).toEqual([
      'S:added:band 2',
      'G:added:band 2',
    ])
  })
})

describe('fieldCap', () => {
  it("is the smaller of the field's own limit and the max", () => {
    expect(fieldCap(6, 4)).toBe(4)
    expect(fieldCap(1, 4)).toBe(1)
    expect(fieldCap(4, 4)).toBe(4)
  })

  it('is the max for a field with no limit of its own', () => {
    expect(fieldCap(null, 4)).toBe(4)
  })
})

// #260, D46: a max caps a field's total, below its own limit.
describe('the max', () => {
  /** D46's bands at a max of 3: strong then good, each with the max's slots, and the cap. */
  const atMax = (over: Partial<SelectionRules> = {}) =>
    rules({
      bands: [
        {count: 3, min: 0.54},
        {count: 3, min: 0.45},
      ],
      minimum: 0,
      max: 3,
      ...over,
    })
  const plan = (
    candidates: Candidate[],
    state: FieldState = field(),
    over: Partial<SelectionRules> = {},
    opts: Partial<SelectionOptions> = {},
  ) => outcome(planField(candidates, context(), state, atMax(over), options(opts)))
  const five = [
    candidate('S1', 0.7),
    candidate('S2', 0.6),
    candidate('G1', 0.5),
    candidate('G2', 0.48),
    candidate('W', 0.2),
  ]

  it('fills strong first, then good, up to the max though the bands have more room', () => {
    expect(plan(five).tags).toEqual(['S1:added:band 1', 'S2:added:band 1', 'G1:added:band 2'])
  })

  it('takes good matches to the max when there are no strong ones', () => {
    const good = [candidate('G1', 0.5), candidate('G2', 0.48), candidate('W', 0.2)]
    expect(plan(good).tags).toEqual(['G1:added:band 2', 'G2:added:band 2'])
  })

  it("takes the smaller of the field's own limit and the max", () => {
    expect(plan(five, field([], {limit: 6})).tags).toHaveLength(3)
    expect(plan(five, field([], {limit: 2})).tags).toEqual(['S1:added:band 1', 'S2:added:band 1'])
  })

  it('counts existing tags toward the max', () => {
    const kept = plan(five, field(['E1', 'E2']), {}, {existingTags: 'keep'})
    expect(kept.tags).toEqual(['E1:kept:existing', 'E2:kept:existing', 'S1:added:band 1'])
  })

  it('removes weaker existing tags for better matches past the max', () => {
    const scored = [candidate('E1', 0.3), candidate('E2', 0.2), ...five]
    expect(plan(scored, field(['E1', 'E2']))).toEqual({
      tags: ['S1:added:band 1', 'S2:added:band 1', 'G1:added:band 2'],
      removed: ['E1:field-full', 'E2:field-full'],
      overLimit: false,
    })
  })

  it('never removes more existing tags than it adds, leaving a field past the max', () => {
    const scored = [
      candidate('E1', 0.3),
      candidate('E2', 0.25),
      candidate('E3', 0.2),
      candidate('E4', 0.1),
      candidate('S', 0.7),
    ]
    expect(plan(scored, field(['E1', 'E2', 'E3', 'E4']))).toEqual({
      tags: ['E1:kept:existing', 'E2:kept:existing', 'E3:kept:existing', 'S:added:band 1'],
      removed: ['E4:field-full'],
      overLimit: false,
    })
  })

  it("reports over limit against the field's own limit, never the max", () => {
    const many = ['E1', 'E2', 'E3', 'E4', 'E5']
    expect(plan([], field(many), {}, {existingTags: 'keep'}).overLimit).toBe(false)
    expect(plan([], field(many, {limit: 6}), {}, {existingTags: 'keep'}).overLimit).toBe(false)
    expect(plan([], field(many, {limit: 4}), {}, {existingTags: 'keep'}).overLimit).toBe(true)
  })

  it('tops a field up to the minimum, within the max', () => {
    expect(plan(five.slice(4), field(), {minimum: 2}).tags).toEqual(['W:added:minimum'])
    const weak = [candidate('W1', 0.2), candidate('W2', 0.1), candidate('W3', 0.05)]
    expect(plan(weak, field(), {minimum: 3}).tags).toEqual([
      'W1:added:minimum',
      'W2:added:minimum',
      'W3:added:minimum',
    ])
  })
})
