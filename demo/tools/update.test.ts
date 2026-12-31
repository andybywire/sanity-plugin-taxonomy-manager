import assert from 'node:assert/strict'
import {describe, it} from 'node:test'

import {
  addedFacts,
  autoTagged,
  mutationsOf,
  notLanded,
  patchOf,
  planDrafts,
  planUndo,
  planUpdate,
  stagedDrafts,
  tagValues,
  type Change,
  type StoredDocument,
} from './update-plan.ts'

const FIELDS = {concept: ['altLabel', 'related'], page: ['topics', 'primary']}
const ref = (id: string, key = id) => ({_key: key, _ref: id, _type: 'reference'})
const stored = (_id: string, rest: Record<string, unknown> = {}): StoredDocument => ({
  _id,
  _type: 'concept',
  _rev: `rev-${_id}`,
  _updatedAt: '2026-12-26T00:00:00Z',
  ...rest,
})
const page = (_id: string, rest: Record<string, unknown> = {}) =>
  stored(_id, {_type: 'page', ...rest})
const wanted = (_id: string, rest: Record<string, unknown> = {}) => ({
  _id,
  _type: 'concept',
  ...rest,
})

describe('planUpdate', () => {
  it('sets only the named fields that differ, and keeps what they held', () => {
    const {changes, problems} = planUpdate(
      [wanted('a', {title: 'A', altLabel: ['One', 'Two'], related: [ref('b')]})],
      [stored('a', {title: 'A', altLabel: ['One'], related: []})],
      FIELDS,
    )
    assert.deepEqual(problems, [])
    assert.deepEqual(changes, [
      {
        id: 'a',
        rev: 'rev-a',
        set: {altLabel: ['One', 'Two'], related: [ref('b')]},
        before: {altLabel: ['One'], related: []},
      },
    ])
  })
  it('changes nothing the second time, whatever the keys', () => {
    const {changes, problems} = planUpdate(
      [wanted('a', {related: [ref('b')]})],
      [stored('a', {related: [ref('b', 'other-key')]})],
      FIELDS,
    )
    assert.deepEqual([changes, problems], [[], []])
  })
  const reports = (name: string, held: StoredDocument[], pattern: RegExp) =>
    it(`reports ${name}`, () => {
      const {changes, problems} = planUpdate(
        [wanted('a', {title: 'A', altLabel: ['One']})],
        held,
        FIELDS,
      )
      assert.equal(problems.length, 1, problems.join('\n'))
      assert.match(problems[0], pattern)
      assert.ok(changes.every(({set}) => !('title' in set)))
    })
  reports('a document that isn’t there', [], /a isn't in the dataset/)
  reports(
    'a draft, which would undo the change when published',
    [stored('a', {title: 'A'}), stored('drafts.a', {title: 'A'})],
    /unpublished copy, drafts\.a/,
  )
  reports(
    'a release version',
    [stored('a', {title: 'A'}), stored('versions.r1.a', {title: 'A'})],
    /unpublished copy, versions\.r1\.a/,
  )
  reports('another field that was edited', [stored('a', {title: 'B'})], /title isn't as it was/)
  reports(
    'a field the files don’t have',
    [stored('a', {title: 'A', note: 'mine'})],
    /note isn't as it was/,
  )
  reports(
    'an entry someone added, rather than removing it',
    [stored('a', {title: 'A', altLabel: ['One', 'Mine']})],
    /altLabel holds Mine/,
  )
  it('reports a single tag someone chose', () => {
    const page = {_type: 'page'}
    const {changes, problems} = planUpdate(
      [{...wanted('p'), ...page, primary: {_ref: 'x', _type: 'reference'}}],
      [{...stored('p'), ...page, primary: {_ref: 'y', _type: 'reference'}}],
      FIELDS,
    )
    assert.deepEqual(changes, [])
    assert.match(problems[0], /primary holds y/)
  })
})

describe('planUpdate, where the files dropped a label', () => {
  const LABELS = {concept: ['altLabel', 'hiddenLabel', 'related', 'exactMatch']}
  const plan = (
    file: Record<string, unknown>,
    held: Record<string, unknown>,
    ...remove: string[]
  ) =>
    planUpdate([wanted('a', file)], [stored('a', held)], LABELS, new Set(), {
      remove: new Set(remove),
    })

  it('moves a hidden label that the files show now, whatever its capitals', () => {
    const {changes, problems, removed} = plan(
      {altLabel: ['Pimples', 'Whiteheads'], hiddenLabel: ['zits']},
      {altLabel: ['Pimples'], hiddenLabel: ['zits', 'whiteheads']},
    )
    assert.deepEqual(problems, [])
    assert.deepEqual(changes[0].set, {
      altLabel: ['Pimples', 'Whiteheads'],
      hiddenLabel: ['zits'],
    })
    assert.deepEqual(changes[0].before, {
      altLabel: ['Pimples'],
      hiddenLabel: ['zits', 'whiteheads'],
    })
    assert.deepEqual(removed, [
      {id: 'a', field: 'hiddenLabel', entry: 'whiteheads', shownAs: 'Whiteheads'},
    ])
  })
  it('empties the field when its only hidden label moved', () => {
    const {changes} = plan({altLabel: ['Carpets']}, {hiddenLabel: ['carpets']})
    assert.deepEqual(changes[0].set, {altLabel: ['Carpets'], hiddenLabel: null})
  })
  it('stops on the other way round, since someone may have chosen to show it', () => {
    const {changes, problems} = plan({hiddenLabel: ['whiteheads']}, {altLabel: ['Whiteheads']})
    assert.deepEqual(changes[0]?.set.altLabel, undefined)
    assert.match(problems[0], /altLabel holds Whiteheads/)
  })
  it('stops on a dropped label, or a dropped link, that isn’t named', () => {
    const {problems} = plan(
      {hiddenLabel: ['smelly breath']},
      {hiddenLabel: ['halitosis', 'smelly breath'], exactMatch: ['http://id.example/1']},
    )
    assert.equal(problems.length, 2)
    assert.match(problems[0], /hiddenLabel holds halitosis/)
    assert.match(problems[1], /exactMatch holds http:\/\/id\.example\/1/)
  })
  it('removes one that is named, and keeps what the field held for the undo', () => {
    const {changes, problems, removed} = plan(
      {hiddenLabel: ['smelly breath']},
      {hiddenLabel: ['halitosis', 'smelly breath'], exactMatch: ['http://id.example/1']},
      'halitosis',
      'http://id.example/1',
    )
    assert.deepEqual(problems, [])
    assert.deepEqual(changes[0].set, {hiddenLabel: ['smelly breath'], exactMatch: null})
    assert.deepEqual(changes[0].before, {
      hiddenLabel: ['halitosis', 'smelly breath'],
      exactMatch: ['http://id.example/1'],
    })
    assert.deepEqual(
      removed.map(({field, entry, shownAs}) => [field, entry, shownAs]),
      [
        ['hiddenLabel', 'halitosis', undefined],
        ['exactMatch', 'http://id.example/1', undefined],
      ],
    )
  })
  it('still stops on anything else in the same field', () => {
    const {changes, problems} = plan({}, {hiddenLabel: ['halitosis', 'mine']}, 'halitosis')
    assert.deepEqual(changes, [])
    assert.match(problems[0], /hiddenLabel holds mine, /)
  })
  it('takes a name exactly as it’s written', () => {
    assert.match(plan({}, {hiddenLabel: ['BO']}, 'bo').problems[0], /hiddenLabel holds BO/)
  })
  it('never removes a relation or a tag by name', () => {
    assert.match(plan({}, {related: [ref('b')]}, 'b').problems[0], /related holds b/)
  })
  it('says when a name removes nothing', () => {
    const {problems} = plan({hiddenLabel: ['zits']}, {hiddenLabel: ['zits']}, 'zits', 'halitosys')
    assert.deepEqual(problems, [
      '"zits" can’t be removed: no concept holds it that the files don’t give it',
      '"halitosys" can’t be removed: no concept holds it that the files don’t give it',
    ])
  })
  it('is undone like any other change', () => {
    const {changes} = plan({}, {hiddenLabel: ['halitosis']}, 'halitosis')
    const {changes: back} = planUndo(changes, [stored('a')])
    assert.deepEqual((back[0] as Change).set, {hiddenLabel: ['halitosis']})
  })
})

describe('planUpdate, told to add facts', () => {
  const record = {number: '1927.1', url: 'https://example.com/1'}
  const facts = {...record, height: 1.013, outline: {x: 0.1, y: 0.2}}
  const add = (file: Record<string, unknown>, held: Record<string, unknown>, facts = true) =>
    planUpdate(
      [wanted('a', {title: 'A', ...file})],
      [stored('a', {title: 'A', ...held})],
      FIELDS,
      new Set(),
      {addFacts: facts},
    )

  it('adds what a record doesn’t have yet, and keeps what it held', () => {
    const {changes, problems} = add({record: facts}, {record})
    assert.deepEqual(problems, [])
    assert.deepEqual(changes, [{id: 'a', rev: 'rev-a', set: {record: facts}, before: {record}}])
  })
  it('stops on the same document without being told to', () => {
    const {changes, problems} = add({record: facts}, {record}, false)
    assert.deepEqual(changes, [])
    assert.deepEqual(problems, ["a: record isn't as it was imported"])
  })
  it('adds a field that isn’t there at all, and one that’s empty', () => {
    const {changes} = add({record, height: 2}, {record: null})
    assert.deepEqual(changes[0].set, {record, height: 2})
    assert.deepEqual(changes[0].before, {record: null, height: null})
  })
  it('adds within an object inside a record', () => {
    const {changes, problems} = add({record: facts}, {record: {...record, outline: {x: 0.1}}})
    assert.deepEqual(problems, [])
    assert.deepEqual(changes[0].set, {record: facts})
  })
  it('adds them along with the fields it’s told to bring up to date, in one change', () => {
    const {changes} = add({record: facts, altLabel: ['One']}, {record})
    assert.equal(changes.length, 1)
    assert.deepEqual(changes[0].set, {altLabel: ['One'], record: facts})
  })
  const stops = (name: string, held: Record<string, unknown>, file = {record: facts} as object) =>
    it(`stops on ${name}`, () => {
      const {changes, problems} = add({...file}, held)
      assert.deepEqual(changes, [])
      assert.equal(problems.length, 1)
      assert.match(problems[0], /record isn't as it was imported/)
    })
  stops('a fact someone changed', {record: {...record, number: '1927.2'}})
  stops('a fact someone changed deeper in', {record: {...record, outline: {x: 0.5}}})
  stops('a fact someone added', {record: {...record, note: 'mine'}})
  stops('a fact the files no longer have', {record: facts}, {record})
  stops('a record the files no longer have', {record}, {})
  stops('a fact with its text cleared', {record: {...record, number: ''}})
  stops(
    'a list with fewer entries, which someone may have cut',
    {record: ['a']},
    {record: ['a', 'b']},
  )
  it('says nothing of a record that has them already, in any order', () => {
    const {url, number, ...rest} = facts
    assert.deepEqual(add({record: facts}, {record: {...rest, url, number}}), {
      changes: [],
      problems: [],
      removed: [],
    })
  })
  it('still stops on another field that was edited, and adds nothing to that document', () => {
    const {changes, problems} = add({record: facts}, {record, title: 'Mine'})
    assert.deepEqual(changes, [])
    assert.match(problems[0], /title isn't as it was/)
  })
  it('is undone to exactly what was there', () => {
    const {changes} = add({record: facts, height: 2}, {record})
    const after = stored('a', {title: 'A', record: facts, height: 2})
    assert.deepEqual(notLanded(changes, [after]), [])
    const undo = planUndo(changes, [after])
    assert.deepEqual(undo.problems, [])
    assert.deepEqual(patchOf(undo.changes[0] as Change), {
      patch: {id: 'a', ifRevisionID: 'rev-a', set: {record}, unset: ['height']},
    })
    const edited = stored('a', {title: 'A', record: {...facts, number: 'mine'}, height: 2})
    assert.match(planUndo(changes, [edited]).problems[0], /record changed since/)
  })
  it('names each fact added, however deep', () => {
    assert.deepEqual(addedFacts(record, facts, 'record'), ['record.height', 'record.outline'])
    assert.deepEqual(addedFacts(null, 2, 'height'), ['height'])
    assert.deepEqual(addedFacts({outline: {x: 1}}, {outline: {x: 1, y: 2}}, 'r'), ['r.outline.y'])
  })
})

describe('planUndo', () => {
  const made = [{id: 'a', rev: 'old', set: {altLabel: ['One']}, before: {altLabel: null}}]
  it('puts back what was there, and takes away what wasn’t', () => {
    const {changes, problems} = planUndo(made, [stored('a', {altLabel: ['One']})])
    assert.deepEqual(problems, [])
    assert.deepEqual(patchOf(changes[0] as Change), {
      patch: {id: 'a', ifRevisionID: 'rev-a', unset: ['altLabel']},
    })
  })
  it('leaves a field someone has edited since', () => {
    const {changes, problems} = planUndo(made, [stored('a', {altLabel: ['One', 'Mine']})])
    assert.deepEqual(changes, [])
    assert.match(problems[0], /altLabel changed since/)
  })
  const removed = page('drafts.p', {title: 'P', topics: [ref('x')]})
  const removal = {id: 'drafts.p', rev: 'rev-drafts.p', removed}
  it('puts a removed draft back as it was, but for what Sanity sets', () => {
    const {changes, problems} = planUndo([removal], [page('p', {title: 'P'})])
    assert.deepEqual(problems, [])
    assert.deepEqual(mutationsOf(changes[0]), [
      {create: {_id: 'drafts.p', _type: 'page', title: 'P', topics: [ref('x')]}},
    ])
  })
  it('keeps a draft someone has made since', () => {
    const {changes, problems} = planUndo([removal], [page('p'), page('drafts.p', {title: 'Q'})])
    assert.deepEqual(changes, [])
    assert.match(problems[0], /drafts\.p is there again/)
  })
})

describe('planDrafts', () => {
  const tags = {page: ['topics', 'primary']}
  const published = page('p', {title: 'P', slug: {current: 'p'}})
  const draft = page('drafts.p', {
    title: 'P',
    slug: {current: 'p'},
    topics: [ref('x')],
    _system: {base: {id: 'p', rev: 'rev-p'}},
  })
  const byAutoTag = new Map([['p', [{rev: 'rev-drafts.p', hadDraft: false}]]])

  it('removes a draft that holds only what AutoTag staged, and keeps all of it', () => {
    assert.deepEqual(planDrafts([published, draft], tags, byAutoTag), {
      removals: [{id: 'drafts.p', rev: 'rev-drafts.p', removed: draft}],
      left: [],
    })
  })
  const leaves = (
    name: string,
    held: StoredDocument[],
    pattern: RegExp,
    staged: Parameters<typeof planDrafts>[2] = byAutoTag,
  ) =>
    it(`leaves alone ${name}`, () => {
      const {removals, left} = planDrafts(held, tags, staged)
      assert.deepEqual(removals, [])
      assert.deepEqual(
        left.map(({id}) => id),
        ['p'],
      )
      assert.match(left[0].why, pattern)
    })
  leaves('a draft with another edit', [published, {...draft, title: 'Mine'}], /also changes title/)
  leaves('one with a field added', [published, {...draft, note: 'Mine'}], /also changes note/)
  leaves(
    'one with a field taken away',
    [{...published, level: 'Graduate'}, draft],
    /also changes level/,
  )
  leaves('one saved since AutoTag', [published, {...draft, _rev: 'later'}], /saved after AutoTag/)
  leaves('one AutoTag has no record of', [published, draft], /didn't make/, new Map())
  leaves(
    'one that was there before AutoTag',
    [published, draft],
    /didn't make/,
    new Map([['p', [{rev: 'rev-drafts.p', hadDraft: true}]]]),
  )
  leaves('one never published', [draft], /never been published/)
  leaves(
    'a document also in a release',
    [published, draft, {...draft, _id: 'versions.r1.p'}],
    /in a release/,
  )
  leaves(
    'a concept’s draft',
    [stored('p', {altLabel: ['One']}), stored('drafts.p', {altLabel: ['Two']})],
    /has no tags/,
  )

  // Four schemes staged into one draft, one after another. The first made it, and the last saved it.
  const recordOf = (rev: string, hadDraft: boolean, document = 'p') => ({
    drafted: {documents: [{document, rev, hadDraft}]},
  })
  const four = [
    recordOf('rev-1', false),
    recordOf('rev-2', true),
    recordOf('rev-3', true),
    recordOf('rev-drafts.p', true),
  ]
  const orders = <T>(items: T[]): T[][] =>
    items.length < 2
      ? [items]
      : items.flatMap((item, i) => orders(items.toSpliced(i, 1)).map((rest) => [item, ...rest]))

  it('removes a draft several schemes staged into, whatever order their records come in', () => {
    const every = orders(four)
    assert.equal(every.length, 24)
    for (const records of every)
      assert.deepEqual(planDrafts([published, draft], tags, stagedDrafts(records)), {
        removals: [{id: 'drafts.p', rev: 'rev-drafts.p', removed: draft}],
        left: [],
      })
  })
  leaves(
    'one a person made before any scheme staged into it',
    [published, draft],
    /didn't make/,
    stagedDrafts([recordOf('rev-1', true), ...four.slice(1)]),
  )
  leaves(
    'one saved since the last of several schemes',
    [published, {...draft, _rev: 'later'}],
    /saved after AutoTag/,
    stagedDrafts(four),
  )
  leaves(
    'one several schemes staged into, with another edit',
    [published, {...draft, title: 'Mine'}],
    /also changes title/,
    stagedDrafts(four),
  )
  it('keeps each document’s records apart, and reads one with no drafts', () => {
    const records = [recordOf('a', false), {drafted: null}, {}, recordOf('b', true, 'q')]
    assert.deepEqual(
      stagedDrafts(records),
      new Map([
        ['p', [{rev: 'a', hadDraft: false}]],
        ['q', [{rev: 'b', hadDraft: true}]],
      ]),
    )
  })
})

describe('autoTagged', () => {
  const tags = {page: ['topics', 'primary']}
  const given = new Map([['p', {topics: ['x', 'y'], primary: ['z']}]])
  const single = (_ref: string) => ({_ref, _type: 'reference'})
  const reviewed = {
    _id: 'p',
    _type: 'page',
    title: 'P',
    topics: [ref('y'), ref('w')],
  }
  const asGiven = page('p', {
    title: 'P',
    topics: [ref('x', 'k1'), ref('y', 'k2')],
    primary: single('z'),
  })
  const plan = (held: StoredDocument[], from: typeof given = given) =>
    autoTagged([reviewed], held, tags, from)

  it('lets a document’s tags be replaced where every field holds what AutoTag gave', () => {
    assert.deepEqual(plan([asGiven]), {replaceable: new Set(['p']), left: []})
  })
  const leaves = (name: string, held: StoredDocument[], pattern: RegExp, from?: typeof given) =>
    it(`leaves alone ${name}`, () => {
      const {replaceable, left} = plan(held, from)
      assert.deepEqual([...replaceable], [])
      assert.deepEqual(
        left.map(({id}) => id),
        ['p'],
      )
      assert.match(left[0].why, pattern)
    })
  leaves('one with a tag added', [{...asGiven, topics: [ref('x'), ref('y'), ref('v')]}], /topics/)
  leaves('one with a tag taken away', [{...asGiven, topics: [ref('x')]}], /topics/)
  leaves(
    'one with its tags in another order',
    [{...asGiven, topics: [ref('y'), ref('x')]}],
    /topics/,
  )
  leaves('one where only one field was changed', [{...asGiven, primary: single('v')}], /primary/)
  leaves('one whose tags were cleared', [{...asGiven, topics: undefined}], /topics/)
  leaves(
    'one with the reviewed tags in one field only',
    [{...asGiven, topics: reviewed.topics}],
    /topics/,
  )
  leaves('one AutoTag has no result for', [asGiven], /no record/, new Map())
  leaves('one with a draft', [asGiven, page('drafts.p', {title: 'P'})], /drafts\.p/)
  leaves('one in a release', [asGiven, page('versions.r1.p', {title: 'P'})], /versions\.r1\.p/)
  it('says nothing of one that has the reviewed tags already, or isn’t there', () => {
    const nothing = {replaceable: new Set(), left: []}
    assert.deepEqual(plan([page('p', {title: 'P', topics: [ref('y', 'k'), ref('w')]})]), nothing)
    assert.deepEqual(plan([]), nothing)
  })

  it('replaces them, empties a field that should have none, and undoes both', () => {
    const {changes, problems} = planUpdate([reviewed], [asGiven], FIELDS, new Set(['p']))
    assert.deepEqual(problems, [])
    assert.deepEqual(changes, [
      {
        id: 'p',
        rev: 'rev-p',
        set: {topics: reviewed.topics, primary: null},
        before: {topics: asGiven.topics, primary: asGiven.primary},
      },
    ])
    const {primary: _, ...rest} = asGiven
    const after = {...rest, topics: reviewed.topics, _rev: 'later'}
    assert.deepEqual(notLanded(changes, [after]), [])
    const undo = planUndo(changes, [after])
    assert.deepEqual(undo.problems, [])
    assert.deepEqual(mutationsOf(undo.changes[0]), [
      {
        patch: {
          id: 'p',
          ifRevisionID: 'later',
          set: {topics: asGiven.topics, primary: asGiven.primary},
        },
      },
    ])
  })
  it('replaces nothing without being told to', () => {
    const {changes, problems} = planUpdate([reviewed], [asGiven], FIELDS)
    assert.deepEqual(changes, [])
    assert.equal(problems.length, 2)
  })
  it('still stops on another field that was edited', () => {
    const edited = {...asGiven, title: 'Mine'}
    const {problems} = planUpdate([reviewed], [edited], FIELDS, new Set(['p']))
    assert.match(problems[0], /title isn't as it was/)
  })
})

describe('mutationsOf and notLanded', () => {
  const removed = page('drafts.p', {title: 'P'})
  const removal = {id: 'drafts.p', rev: 'rev-drafts.p', removed}
  it('checks a draft’s revision before deleting it', () => {
    const [check, remove] = mutationsOf(removal) as {patch?: {ifRevisionID: string}}[]
    assert.equal(check.patch?.ifRevisionID, 'rev-drafts.p')
    assert.deepEqual(remove, {delete: {id: 'drafts.p'}})
  })
  it('says nothing when everything landed', () => {
    const change = {id: 'a', rev: 'r', set: {altLabel: ['One'], related: null}, before: {}}
    const back = {id: 'drafts.q', restored: page('drafts.q', {title: 'Q', _rev: 'old'})}
    const after = [stored('a', {altLabel: ['One']}), page('drafts.q', {title: 'Q'})]
    assert.deepEqual(notLanded([change, removal, back], after), [])
  })
  it('names what didn’t', () => {
    const change = {id: 'a', rev: 'r', set: {altLabel: ['One']}, before: {}}
    const back = {id: 'drafts.q', restored: page('drafts.q', {title: 'Q'})}
    const after = [stored('a'), removed, page('drafts.q', {title: 'R'})]
    assert.deepEqual(notLanded([change, removal, back], after), [
      "a: altLabel isn't as it was set",
      'drafts.p is still there',
      "drafts.q isn't as it was",
    ])
  })
})

describe('tagValues', () => {
  const concepts = new Map(
    ['A', 'B', 'C'].map((label) => [label, {id: `c-${label}`, conceptId: `id${label}`}]),
  )
  const fields = [
    {name: 'topics', max: 2},
    {name: 'primary', max: 'one' as const},
  ]
  it('writes references, keyed in a list and bare on their own', () => {
    const {values, left} = tagValues('p', {topics: ['A', 'B'], primary: ['A']}, fields, concepts)
    assert.deepEqual(left, [])
    assert.deepEqual(values, {
      topics: [ref('c-A', 'idA'), ref('c-B', 'idB')],
      primary: {_ref: 'c-A', _type: 'reference'},
    })
  })
  it('keeps to each limit, and says what it left out', () => {
    const {values, left} = tagValues(
      'p',
      {topics: ['A', 'B', 'C', 'Z'], primary: ['A', 'B']},
      fields,
      concepts,
    )
    assert.equal((values.topics as unknown[]).length, 2)
    assert.deepEqual(left, [
      'p: topics "Z" isn\'t a concept',
      'p: topics "C" is past its limit of 2',
      'p: primary "B" is past its limit of 1',
    ])
  })
  it('takes only its branch’s concepts where it has one', () => {
    const {values, left} = tagValues(
      'p',
      {topics: ['A', 'B']},
      [{name: 'topics', max: 2, offers: new Set(['B'])}],
      concepts,
    )
    assert.deepEqual(values, {topics: [ref('c-B', 'idB')]})
    assert.deepEqual(left, ['p: topics "A" is outside the branch it takes'])
  })
  it('leaves a field with no tags unset', () => {
    assert.deepEqual(tagValues('p', {topics: [], primary: []}, fields, concepts).values, {})
  })
})
