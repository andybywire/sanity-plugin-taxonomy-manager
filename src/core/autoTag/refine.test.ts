import {describe, expect, it, vi} from 'vitest'

import type {Calibration} from './calibration'
import {conceptFingerprint} from './fingerprint'
import {
  emptyConceptRecord,
  markKey,
  scoreKey,
  withMark,
  withScores,
  type ConceptRecord,
} from './records'
import {assembleRefine, driveRefine, planRefine, type RefineInput} from './refine'
import type {ForwardRequest, RunConcept, RunDocument} from './run'
import type {ForwardScores} from './search'
import {DEFAULT_SELECTION_RULES} from './selection'
import {DEFAULT_SELECTION_SETTINGS} from './settings'

const concept = (id: string, over: Partial<RunConcept> = {}): RunConcept => ({
  id,
  prefLabel: id.toUpperCase(),
  definition: `${id} defined.`,
  top: false,
  hasNarrower: false,
  broader: [],
  ...over,
})
const HELD: Calibration = {
  floor: 5,
  mins: [0.45, 0.54],
  shares: [0.2, 0.08],
  pairs: 100,
  documents: 50,
  concepts: 20,
  thin: false,
}
/** A concept's record: self-match 9, scored for `scheme` over the documents given. */
const recorded = (
  c: RunConcept,
  scores: Record<string, number> = {other: 5.5},
  scheme = 'scheme',
): ConceptRecord =>
  withScores(emptyConceptRecord(c.id), {
    scheme,
    queryFingerprint: conceptFingerprint(c),
    self: 9,
    scoredAt: 't0',
    scores: Object.entries(scores).map(([doc, raw]) => ({
      doc,
      raw,
      docFingerprint: `fp-${doc}`,
      kept: true,
    })),
  })

const CONCEPTS = Array.from({length: 20}, (_, i) => concept(`k${i}`))
const document = (over: Partial<RunDocument> = {}): RunDocument => ({
  id: 'd1',
  type: 'article',
  fingerprint: 'fp-d1',
  chunks: ['Text.'],
  fields: [{field: 'topics', existing: [], limit: null}],
  ...over,
})
const input = (over: Partial<RefineInput> = {}): RefineInput => ({
  scheme: 'scheme',
  concepts: CONCEPTS,
  document: document(),
  records: CONCEPTS.map((c) => recorded(c)),
  calibration: HELD,
  floors: {strong: 0.5, good: 0.4},
  held: null,
  modelShift: null,
  rules: {...DEFAULT_SELECTION_RULES, shortlistSize: 3},
  ...over,
})
/** The document's one chunk search: k0 the closest, down to k19. */
const CHUNKS = [CONCEPTS.map((c, i) => ({concept: c.id, score: 8 - i / 10}))]

describe('planRefine', () => {
  it('scores the best concepts found, best first, against the document alone', () => {
    const plan = planRefine(input(), CHUNKS)
    expect(plan.requests.map((r) => r.concept)).toEqual(['k0', 'k1', 'k2'])
    expect(plan.requests[0]).toEqual({
      concept: 'k0',
      text: expect.stringContaining('k0 defined.'),
      scope: {ids: ['d1']},
      kept: true,
    })
    // The panel's own Good, from the scheme's stored matches at its precision level.
    expect(plan.bar).toEqual({floor: 5, good: expect.closeTo(0.425, 10)})
    expect(plan.leftOut).toEqual([])
  })

  // An author pays for each document they edit: a run searches them, once for many.
  it('searches no existing tag for its own sake, and at most eight', () => {
    const fields = [{field: 'topics', existing: ['k9', 'k1'], limit: null}]
    const plan = planRefine(input({document: document({fields})}), CHUNKS)
    expect(plan.requests.map((r) => r.concept)).toEqual(['k0', 'k1', 'k2'])
    const many = planRefine(input({rules: DEFAULT_SELECTION_RULES}), CHUNKS)
    expect(many.requests).toHaveLength(8)
  })

  describe('with a field filtered to a branch', () => {
    const root = concept('root', {conceptId: 'br', hasNarrower: true})
    const concepts = [root, ...CONCEPTS.map((c, i) => (i >= 15 ? {...c, broader: ['root']} : c))]
    const genre = {field: 'genre', existing: [], limit: null, branchId: 'br'}
    const topics = {field: 'topics', existing: [], limit: null}
    const plan = (fields: RunDocument['fields']) =>
      planRefine(
        input({concepts, document: document({fields}), rules: DEFAULT_SELECTION_RULES}),
        CHUNKS,
      ).requests.map(({concept: id, kept}) => (kept ? `${id}*` : id))

    it('keeps the branch’s best three among the eight', () => {
      expect(plan([topics, genre])).toEqual([
        ...['k0*', 'k1*', 'k2', 'k3', 'k4'],
        ...['k15*', 'k16*', 'k17*'],
      ])
    })

    // Three branches' best fill the eight: the other field's own best two are ranked all the same.
    it('always searches the best two for a field that takes the whole scheme', () => {
      const roots = ['x', 'y', 'z'].map((id) => concept(id, {conceptId: id, hasNarrower: true}))
      const under = (i: number) => (i < 8 ? [] : [['x'], ['y'], ['z']][Math.floor((i - 8) / 4)])
      const branched = [...roots, ...CONCEPTS.map((c, i) => ({...c, broader: under(i)}))]
      const fields = ['x', 'y', 'z'].map((branchId) => ({...genre, field: branchId, branchId}))
      const searched = (of: RunDocument['fields']) =>
        planRefine(
          input({
            concepts: branched,
            document: document({fields: of}),
            rules: DEFAULT_SELECTION_RULES,
          }),
          CHUNKS,
        ).requests.map((r) => r.concept)
      expect(searched([topics, ...fields])).toEqual([
        ...['k0', 'k1'],
        ...['k8', 'k9', 'k10', 'k12', 'k13', 'k14', 'k16', 'k17', 'k18'],
      ])
      expect(searched(fields)).toHaveLength(9)
    })

    it('searches the branch alone when no field could take anything else', () => {
      expect(plan([genre])).toEqual(['k15*', 'k16*', 'k17*', 'k18', 'k19'])
    })
  })

  // #306: a search each, saved.
  describe('with concepts an author has pinned or blocked', () => {
    const topics = {field: 'topics', existing: [], limit: null}
    const themes = {...topics, field: 'themes'}
    const plan = (fields: RunDocument['fields'], settled: Record<string, string[]>) =>
      planRefine(
        input({
          document: document({fields}),
          settled: new Map(Object.entries(settled).map(([f, ids]) => [f, new Set(ids)])),
        }),
        CHUNKS,
      )

    it('searches the next in line instead', () => {
      const {requests} = plan([topics], {topics: ['k0', 'k2']})
      expect(requests.map((r) => r.concept)).toEqual(['k1', 'k3', 'k4'])
    })

    it('searches one still that another field could take', () => {
      const {requests} = plan([topics, themes], {topics: ['k0']})
      expect(requests.map((r) => r.concept)).toEqual(['k0', 'k1', 'k2'])
    })

    // Three misses the first field had settled would have stopped before them.
    it('always searches each field’s own best two', () => {
      const settled = {topics: ['k0', 'k1', 'k2', 'k3']}
      const {requests} = plan([topics, themes], settled)
      expect(requests.filter((r) => r.kept).map((r) => r.concept)).toEqual([
        ...['k0', 'k1'],
        ...['k4', 'k5'],
      ])
    })

    it('doesn’t say one too new to rank was left out, where there was nothing to rank it for', () => {
      const records = CONCEPTS.slice(1).map((c) => recorded(c))
      const settled = new Map([['topics', new Set(['k0'])]])
      expect(planRefine(input({records, settled}), CHUNKS).leftOut).toEqual([])
      expect(planRefine(input({records}), CHUNKS).leftOut).toEqual(['k0'])
    })
  })

  // Writing a record for a concept the scheme hasn't scored would hide it from the next refresh.
  it('leaves out a concept new or edited since the scheme’s last refresh, and says so', () => {
    const edited = {...CONCEPTS[1], definition: 'Defined anew.'}
    const plan = planRefine(
      input({
        concepts: [CONCEPTS[0], edited, ...CONCEPTS.slice(2)],
        records: CONCEPTS.slice(1).map((c) => recorded(c)),
      }),
      CHUNKS,
    )
    // Others take their places in the shortlist.
    expect(plan.requests.map((r) => r.concept)).toEqual(['k2', 'k3', 'k4'])
    expect(plan.leftOut).toEqual(['k0', 'k1'])
  })

  // A field may show six matches, and any of them could be new.
  it('says so of every one, however far down', () => {
    const plan = planRefine(input({records: CONCEPTS.slice(0, 12).map((c) => recorded(c))}), CHUNKS)
    expect(plan.leftOut).toEqual(CONCEPTS.slice(12).map((c) => c.id))
  })
})

describe('driveRefine', () => {
  const requests = planRefine(input(), CHUNKS).requests
  const answers =
    (scores: Record<string, ForwardScores>) =>
    ({concept: id}: ForwardRequest) =>
      Promise.resolve(scores[id] ?? {self: 9, scores: new Map([['d1', 7]])})

  it('sends each search in turn, and reports each', async () => {
    const forward = vi.fn(answers({}))
    const onProgress = vi.fn()
    const driven = await driveRefine('d1', requests, forward, {onProgress})
    expect(driven).toMatchObject({status: 'done', spent: 3})
    expect(forward).toHaveBeenCalledTimes(3)
    expect(onProgress.mock.calls.map(([p]) => p)).toEqual([
      {spent: 1, estimate: 3},
      {spent: 2, estimate: 3},
      {spent: 3, estimate: 3},
    ])
  })

  it('stops after one search when Sanity hasn’t embedded the document yet', async () => {
    const forward = vi.fn(answers({k0: {self: 9, scores: new Map()}}))
    const driven = await driveRefine('d1', requests, forward)
    expect(driven).toEqual({status: 'not-embedded', reason: 'missing', spent: 1})
    expect(forward).toHaveBeenCalledTimes(1)
  })

  describe('the text Sanity has embedded', () => {
    const document = {title: 'New title'}
    const holding = (text: string) => ({
      self: 9,
      scores: new Map([['d1', 7]]),
      embedded: new Map([['d1', [{field: 'title', text}]]]),
    })

    it('stops after one search when it’s from before an edit', async () => {
      const forward = vi.fn(() => Promise.resolve(holding('Old title')))
      const driven = await driveRefine('d1', requests, forward, {document})
      expect(driven).toEqual({status: 'not-embedded', reason: 'stale', spent: 1})
    })

    it('is asked for only until it’s been checked', async () => {
      const forward = vi.fn((_request: ForwardRequest, _embeddedText: boolean) =>
        Promise.resolve(holding('New title')),
      )
      const driven = await driveRefine('d1', requests, forward, {document})
      expect(driven).toMatchObject({status: 'done', stale: false})
      expect(forward.mock.calls.map(([, embeddedText]) => embeddedText)).toEqual([
        true,
        false,
        false,
      ])
    })

    // A document it can't read as Sanity does would never pass.
    it('stops a refine only once: the next goes on, and says so', async () => {
      const forward = vi.fn(() => Promise.resolve(holding('Old title')))
      const driven = await driveRefine('d1', requests, forward, {document, acceptStale: true})
      expect(driven).toMatchObject({status: 'done', stale: true, spent: 3})
    })
  })

  it('goes on past a concept that isn’t embedded itself, which says nothing of the document', async () => {
    const forward = vi.fn(answers({k0: {self: null, scores: new Map()}}))
    expect(await driveRefine('d1', requests, forward)).toMatchObject({status: 'done', spent: 3})
  })

  describe('once results go cold', () => {
    const bar = {floor: 5, good: 0.4}
    const ids = ['a', 'b', 'c', 'd', 'e', 'f']
    const list = (kept: string[] = []) =>
      ids.map((id) => ({concept: id, text: id, scope: {ids: ['d1']}, kept: kept.includes(id)}))
    /** A raw 7 scores 0.5, a match; 6 scores 0.25, a miss. */
    const drive = async (hits: string[], kept?: string[], withBar = true) => {
      const sent: string[] = []
      const forward = ({concept: id}: ForwardRequest) => {
        sent.push(id)
        return Promise.resolve({self: 9, scores: new Map([['d1', hits.includes(id) ? 7 : 6]])})
      }
      const driven = await driveRefine('d1', list(kept), forward, withBar ? {bar} : {})
      return {sent: sent.join(''), spent: driven.spent, status: driven.status}
    }

    it('stops after three misses in a row, and says what it spent', async () => {
      expect(await drive(['a'])).toEqual({sent: 'abcd', spent: 4, status: 'done'})
      expect(await drive(['a', 'c'])).toEqual({sent: 'abcdef', spent: 6, status: 'done'})
    })

    it('still searches a branch’s own, which can all rank low', async () => {
      expect(await drive([], ['e'])).toMatchObject({sent: 'abce'})
      // A match among them warms it up again.
      expect(await drive(['e'], ['e'])).toMatchObject({sent: 'abcef'})
    })

    it('sends every search with nothing to judge them by', async () => {
      expect(await drive([], [], false)).toMatchObject({sent: 'abcdef'})
    })
  })

  it('stops when canceled, and says what it spent when a search fails', async () => {
    const controller = new AbortController()
    const cancels = vi.fn((request: ForwardRequest) => {
      controller.abort()
      return answers({})(request)
    })
    const canceled = await driveRefine('d1', requests, cancels, {signal: controller.signal})
    expect(canceled).toEqual({status: 'aborted', spent: 1})
    const error = new Error('No.')
    const failed = await driveRefine('d1', requests, () => Promise.reject(error))
    expect(failed).toEqual({status: 'failed', spent: 1, error})
  })
})

describe('assembleRefine', () => {
  /** Self-matches of 9 on a floor of 5: a raw 7 scores 0.5. */
  const results = (scores: Record<string, number>, self = 9) => ({
    forward: new Map(
      Object.entries(scores).map(([id, raw]) => [id, {self, scores: new Map([['d1', raw]])}]),
    ),
  })
  const assemble = (raws: Record<string, number>, over: Partial<RefineInput> = {}, self?: number) =>
    assembleRefine({...input(over), now: 't1'}, results(raws, self))

  it('marks each field’s matches Strong or Good by score, best first, and no others', () => {
    const refined = assemble({k0: 7.2, k1: 6.7, k2: 6.2})
    expect(refined.matches.get('topics')).toEqual([
      {concept: 'k0', score: expect.closeTo(0.55, 10), tier: 'strong'},
      {concept: 'k1', score: expect.closeTo(0.425, 10), tier: 'good'},
    ])
    // Every score, so the matches it disagrees with can be told from those never scored (#305).
    expect([...refined.scores.keys()]).toEqual(['k0', 'k1', 'k2'])
  })

  // The panel's own thresholds (D92): held ones could belong to a calibration since replaced (D95).
  it('takes its thresholds from the scheme’s stored matches, at its precision level', () => {
    const records = CONCEPTS.map((c, i) =>
      recorded(c, i === 0 ? {x: 8.6, y: 8.2, z: 7.8} : {x: 5.5}),
    )
    const at = (precision: 'rigorous' | 'permissive') =>
      assemble(
        {k0: 8.0},
        {
          records,
          held: {
            settings: {...DEFAULT_SELECTION_SETTINGS, precision},
            thresholds: {strong: 0.99, good: 0.98},
          },
        },
      )
    // Best matches of 0.9, 0.8, 0.7, and this document's own 0.75.
    expect(at('rigorous').thresholds.strong).toBeCloseTo(0.8, 10)
    expect(at('rigorous').matches.get('topics')?.[0].tier).toBe('good')
    expect(at('permissive').thresholds.strong).toBeCloseTo(0.7, 10)
    expect(at('permissive').matches.get('topics')?.[0].tier).toBe('strong')
  })

  it('gives a branch’s field only its concepts, and leaves what’s blocked to whoever shows them', () => {
    const root = concept('root', {conceptId: 'br', hasNarrower: true})
    const child = {...CONCEPTS[1], broader: ['root']}
    const refined = assemble(
      {k0: 7.2, k1: 7.2},
      {
        concepts: [root, CONCEPTS[0], child, ...CONCEPTS.slice(2)],
        records: CONCEPTS.map((c) =>
          c.id === 'k0'
            ? withMark(recorded(c), {doc: 'd1', field: 'topics', kind: 'excluded', at: 't'})
            : recorded(c),
        ),
        document: document({
          fields: [
            {field: 'topics', existing: [], limit: null},
            {field: 'genre', existing: [], limit: null, branchId: 'br'},
          ],
        }),
      },
    )
    const of = (field: string) => refined.matches.get(field)?.map((m) => m.concept)
    expect(of('topics')).toEqual(['k0', 'k1'])
    expect(of('genre')).toEqual(['k1'])
  })

  describe('what it saves', () => {
    it('writes only this document’s entry in each record, so no one else’s is touched', () => {
      const {mutations} = assemble({k0: 7.2})
      const key = scoreKey('d1')
      expect(mutations).toEqual([
        {
          patch: {
            id: 'autoTag.k0',
            setIfMissing: {scores: []},
            unset: [`scores[_key=="${key}"]`],
          },
        },
        {
          patch: {
            id: 'autoTag.k0',
            insert: {
              after: 'scores[-1]',
              items: [
                {
                  _key: key,
                  doc: 'd1',
                  raw: 7.2,
                  docFingerprint: 'fp-d1',
                  keptBy: ['scheme'],
                  at: 't1',
                },
              ],
            },
          },
        },
      ])
    })

    // Undo the edit, and they'd pass for its scores: its weakest, from before.
    it('clears what other concepts hold of the document’s older text', () => {
      const older = (c: RunConcept, print: string, schemes: string[] = ['scheme']) => {
        const record = recorded(c, {other: 5.5, d1: 6})
        return {
          ...record,
          scores: record.scores.map((e) =>
            e.doc === 'd1' ? {...e, docFingerprint: print, keptBy: schemes} : e,
          ),
        }
      }
      const records = [
        recorded(CONCEPTS[0]),
        older(CONCEPTS[1], 'fp-before'),
        older(CONCEPTS[2], 'fp-before', ['another', 'scheme']),
        older(CONCEPTS[3], 'fp-d1'),
      ]
      const entry = `scores[_key=="${scoreKey('d1')}"]`
      const {mutations} = assemble({k0: 7.2}, {records})
      expect(mutations.slice(2)).toEqual([
        {patch: {id: 'autoTag.k1', unset: [entry]}},
        // Another scheme's run keeps this one: that's its to decide.
        {patch: {id: 'autoTag.k2', set: {[`${entry}.keptBy`]: ['another']}}},
      ])
    })

    it('leaves the marks alone', () => {
      const marked = withMark(recorded(CONCEPTS[0]), {
        doc: 'd1',
        field: 'topics',
        kind: 'sticky',
        at: 't',
      })
      const {mutations} = assemble({k0: 7.2}, {records: [marked]})
      expect(JSON.stringify(mutations)).not.toContain(markKey('d1', 'topics'))
    })

    // New scores beside an old self-match would share no scale (D59).
    it('saves the change instead of the scores when Sanity’s embedding model has changed', () => {
      const refined = assemble({k0: 7.2, k1: 6.7, k2: 6.2}, {}, 9.4)
      expect(refined.modelShift).toMatchObject({compared: 3, moved: 3, at: 't1'})
      const ids = refined.mutations.map((m) =>
        'patch' in m ? m.patch.id : m.createIfNotExists._id,
      )
      expect(new Set(ids)).toEqual(new Set(['autoTag.scheme']))
      expect(refined.matches.get('topics')?.length).toBeGreaterThan(0)
    })
  })
})
