/** Run with `pnpm demo:test`. Node's own runner: the studio is outside the plugin's test suite. */
import assert from 'node:assert/strict'
import {describe, it} from 'node:test'

import {parseContent} from './content.ts'
import {parseCsv, parseTable, toCsv} from './csv.ts'
import {sharedPhrases} from './phrases.ts'
import {buildTaxonomy, COLUMNS, OPTIONAL_COLUMNS, type MatchVocabulary} from './taxonomy.ts'
import {fieldValue} from './values.ts'

describe('csv', () => {
  it('reads quoted commas, quotes and line breaks, and a spreadsheet’s BOM and CRLF', () => {
    assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi""\nthere"\r\n'), [
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ])
  })
  it('writes what it reads back the same', () => {
    const rows = [
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['', 'line\nbreak'],
    ]
    assert.deepEqual(parseCsv(toCsv(rows)), rows)
  })
  it('refuses an unclosed quote', () => {
    assert.throws(() => parseCsv('a\n"open'), /never closes/)
  })
  it('reports a wrong header and a short row', () => {
    assert.match(parseTable('a,c\n1,2\n', ['a', 'b']).problems[0], /columns must be a, b/)
    const {problems} = parseTable('a,b\n1\n', ['a', 'b'])
    assert.match(problems[0], /row 2 has 1 cell/)
  })
  it('takes optional columns after the others, any of them in order, and reads a missing one as blank', () => {
    const read = (text: string) => parseTable(text, ['a', 'b'], ['c', 'd'])
    assert.deepEqual(read('a,b\n1,2\n').rows[0].cells, {a: '1', b: '2', c: '', d: ''})
    assert.deepEqual(read('a,b,d\n1,2,4\n').rows[0].cells, {a: '1', b: '2', c: '', d: '4'})
    assert.match(read('a,b,d,c\n1,2,4,3\n').problems[0], /then optionally c, d/)
    assert.match(read('a,c,b\n1,3,2\n').problems[0], /columns must be a, b/)
  })
})

const row = (cells: Partial<Record<(typeof COLUMNS)[number], string>>) =>
  COLUMNS.map((column) => cells[column] ?? '')
const full = {definition: 'A kind of thing.', example: 'A scene.'}
const taxonomy = (rows: string[][], labelOnly: string[] = []) =>
  buildTaxonomy({
    where: 't.csv',
    csv: toCsv([[...COLUMNS], ...rows]),
    scheme: {id: 'x-scheme', schemeId: 'aaaaaa', title: 'X'},
    description: 'About X.',
    baseIri: 'https://example.com/x/',
    idPrefix: 'x-concept-',
    labelOnly,
  })

describe('taxonomy', () => {
  it('builds the scheme and its concepts, with top concepts apart', () => {
    const {documents, problems} = taxonomy([
      row({id: 'top', conceptId: 'bbbbbb', prefLabel: 'Top', ...full}),
      row({id: 'low', conceptId: 'cccccc', prefLabel: 'Low', broader: 'top', ...full}),
    ])
    assert.deepEqual(problems, [])
    const [scheme, top, low] = documents
    assert.deepEqual(scheme.topConcepts, [
      {_key: 'bbbbbb', _ref: 'x-concept-top', _type: 'reference'},
    ])
    assert.deepEqual(scheme.concepts, [{_key: 'cccccc', _ref: 'x-concept-low', _type: 'reference'}])
    assert.deepEqual(top.broader, [])
    assert.deepEqual(low.broader, [{_key: 'bbbbbb', _ref: 'x-concept-top', _type: 'reference'}])
    assert.equal('altLabel' in low, false)
  })
  it('takes several broader concepts and alternate labels, split at |', () => {
    const {documents} = taxonomy([
      row({id: 'a', conceptId: 'bbbbbb', prefLabel: 'A', ...full}),
      row({id: 'b', conceptId: 'cccccc', prefLabel: 'B', ...full}),
      row({
        id: 'c',
        conceptId: 'dddddd',
        prefLabel: 'C',
        broader: 'a | b',
        altLabel: 'See | Sea',
        ...full,
      }),
    ])
    assert.equal(documents[3].broader.length, 2)
    assert.deepEqual(documents[3].altLabel, ['See', 'Sea'])
  })
  it('says which concepts can be tags: not a top concept with narrower ones', () => {
    const {candidates} = taxonomy([
      row({id: 'top', conceptId: 'bbbbbb', prefLabel: 'Top', ...full}),
      row({id: 'low', conceptId: 'cccccc', prefLabel: 'Low', broader: 'top', ...full}),
      row({id: 'flat', conceptId: 'dddddd', prefLabel: 'Flat', ...full}),
    ])
    assert.deepEqual(candidates, ['Low', 'Flat'])
  })
  const reports = (name: string, rows: string[][], pattern: RegExp, labelOnly?: string[]) =>
    it(`reports ${name}`, () => {
      const {problems} = taxonomy(rows, labelOnly)
      assert.ok(
        problems.some((problem) => pattern.test(problem)),
        problems.join('\n') || 'no problems',
      )
    })
  const a = row({id: 'a', conceptId: 'bbbbbb', prefLabel: 'A', ...full})
  reports(
    'a repeated id',
    [a, row({id: 'a', conceptId: 'c1c1c1', prefLabel: 'B', ...full})],
    /duplicate id/,
  )
  reports(
    'a repeated label',
    [a, row({id: 'b', conceptId: 'cccccc', prefLabel: 'a', ...full})],
    /duplicate label/,
  )
  reports(
    'a repeated identifier',
    [a, row({id: 'b', conceptId: 'bbbbbb', prefLabel: 'B', ...full})],
    /duplicate conceptId/,
  )
  reports(
    'an unknown broader',
    [row({id: 'a', conceptId: 'bbbbbb', prefLabel: 'A', broader: 'zz', ...full})],
    /unknown broader "zz"/,
  )
  reports(
    'no example',
    [row({id: 'a', conceptId: 'bbbbbb', prefLabel: 'A', definition: 'D.'})],
    /no example/,
  )
  reports('a listed exception that has text', [a], /listed as label-only/, ['A'])
  reports('a listed exception that is not there', [a], /no concept "Gone"/, ['Gone'])
  reports(
    'text too long for one query',
    [
      row({
        id: 'a',
        conceptId: 'bbbbbb',
        prefLabel: 'A',
        definition: 'x'.repeat(2600),
        example: 'E.',
      }),
    ],
    /2,500/,
  )
  reports(
    'a loop',
    [
      row({id: 'a', conceptId: 'bbbbbb', prefLabel: 'A', broader: 'b', ...full}),
      row({id: 'b', conceptId: 'cccccc', prefLabel: 'B', broader: 'a', ...full}),
    ],
    /loops/,
  )
  reports(
    'a seventh level',
    'abcdefg'.split('').map((id, i) =>
      row({
        id,
        conceptId: id.repeat(6),
        prefLabel: id,
        broader: i ? 'abcdefg'[i - 1] : '',
        ...full,
      }),
    ),
    /level 7/,
  )
  reports(
    'an identifier a spreadsheet would change',
    [row({id: 'a', conceptId: '12E456', prefLabel: 'A', ...full})],
    /as a number/,
  )
  it('allows a listed label-only concept', () => {
    assert.deepEqual(
      taxonomy([row({id: 'a', conceptId: 'bbbbbb', prefLabel: 'A'})], ['A']).problems,
      [],
    )
  })
})

type LinkCells = Partial<
  Record<(typeof COLUMNS)[number] | (typeof OPTIONAL_COLUMNS)[number], string>
>

describe('taxonomy links and hidden labels', () => {
  /** `heart` › `attack` › `silent`, with `test` and `pill` on their own. */
  const linked = (extra: Record<string, LinkCells>, matches: MatchVocabulary | null = 'mesh') => {
    const columns = [...COLUMNS, ...OPTIONAL_COLUMNS]
    const base: LinkCells[] = [
      {id: 'heart', conceptId: 'aaaaab', prefLabel: 'Heart', altLabel: 'Cardiac'},
      {id: 'attack', conceptId: 'aaaaac', prefLabel: 'Heart Attack', broader: 'heart'},
      {id: 'silent', conceptId: 'aaaaad', prefLabel: 'Silent Attack', broader: 'attack'},
      {id: 'test', conceptId: 'aaaaae', prefLabel: 'Test', altLabel: 'Trial | Exam'},
      {id: 'pill', conceptId: 'aaaaaf', prefLabel: 'Pill'},
    ]
    const rows = base.map((cells) => {
      const all: LinkCells = {...cells, ...full, ...extra[cells.id ?? '']}
      return columns.map((column) => all[column] ?? '')
    })
    const {documents, problems} = buildTaxonomy({
      where: 't.csv',
      csv: toCsv([columns, ...rows]),
      scheme: {id: 'x-scheme', schemeId: 'aaaaaa', title: 'X'},
      description: 'About X.',
      baseIri: 'https://example.com/x/',
      idPrefix: 'x-concept-',
      labelOnly: [],
      ...(matches ? {matches} : {}),
    })
    const byId = new Map(documents.map((document) => [document._id, document]))
    return {problems, concept: (id: string) => byId.get(`x-concept-${id}`)!}
  }
  const MESH = 'http://id.nlm.nih.gov/mesh/D009203'
  const reports = (name: string, extra: Record<string, LinkCells>, pattern: RegExp) =>
    it(`reports ${name}`, () => {
      const {problems} = linked(extra)
      assert.equal(problems.length, 1, problems.join('\n') || 'no problems')
      assert.match(problems[0], pattern)
    })

  it('writes hidden labels and outside links, and neither field where there are none', () => {
    const {concept, problems} = linked({
      attack: {hiddenLabel: 'hart attack | heartattack', exactMatch: MESH},
    })
    assert.deepEqual(problems, [])
    assert.deepEqual(concept('attack').hiddenLabel, ['hart attack', 'heartattack'])
    assert.deepEqual(concept('attack').exactMatch, [MESH])
    assert.equal('hiddenLabel' in concept('test'), false)
    assert.equal('exactMatch' in concept('test'), false)
  })
  it('writes a related pair on both concepts, from the one that names it', () => {
    const {concept, problems} = linked({attack: {related: 'test | pill'}})
    const to = (id: string, key: string) => ({
      _key: key,
      _ref: `x-concept-${id}`,
      _type: 'reference',
    })
    assert.deepEqual(problems, [])
    assert.deepEqual(concept('attack').related, [to('test', 'aaaaae'), to('pill', 'aaaaaf')])
    assert.deepEqual(concept('test').related, [to('attack', 'aaaaac')])
    assert.deepEqual(concept('pill').related, [to('attack', 'aaaaac')])
    assert.deepEqual(concept('heart').related, [])
  })
  it('takes MeSH’s longer identifiers too', () => {
    const {problems} = linked({pill: {exactMatch: 'http://id.nlm.nih.gov/mesh/D000086382'}})
    assert.deepEqual(problems, [])
  })

  reports('an unknown related id', {attack: {related: 'nope'}}, /unknown related "nope"/)
  reports('a concept related to itself', {test: {related: 'test'}}, /"Test" is related to itself/)
  reports('one related to its parent', {attack: {related: 'heart'}}, /broader or narrower/)
  reports('one related to its child', {heart: {related: 'attack'}}, /broader or narrower/)
  reports('one related two levels up', {silent: {related: 'heart'}}, /broader or narrower/)
  reports('one related two levels down', {heart: {related: 'silent'}}, /broader or narrower/)
  reports(
    'a pair named from both sides, which would outlive its removal from one',
    {attack: {related: 'test'}, test: {related: 'attack'}},
    /row 5: "Test" and "Heart Attack" are already related/,
  )
  reports(
    'a hidden label that is the concept’s own label, in any case',
    {attack: {hiddenLabel: 'heart attack'}},
    /hidden label "heart attack" repeats one of its own/,
  )
  reports(
    'a hidden label that is its own alternate label',
    {test: {hiddenLabel: 'exam'}},
    /hidden label "exam" repeats one of its own/,
  )
  reports(
    'a hidden label listed twice',
    {test: {hiddenLabel: 'tset | Tset'}},
    /hidden label "Tset" repeats one of its own/,
  )
  reports(
    'a hidden label that is another concept’s preferred label',
    {test: {hiddenLabel: 'pill'}},
    /hidden label "pill" is a label of "Pill"/,
  )
  reports(
    'a hidden label that is another concept’s alternate label',
    {pill: {hiddenLabel: 'trial'}},
    /hidden label "trial" is a label of "Test"/,
  )
  for (const uri of [
    'https://id.nlm.nih.gov/mesh/D009203',
    'http://id.nlm.nih.gov/mesh/D009203.html',
    'http://id.nlm.nih.gov/mesh/D00920',
    'http://id.nlm.nih.gov/mesh/Q000150',
    'D009203',
  ])
    reports(`the malformed MeSH URI ${uri}`, {attack: {exactMatch: uri}}, /isn't a MeSH/)

  const LCSH = 'http://id.loc.gov/authorities/subjects/sh85059653'
  const LONG_LCSH = 'http://id.loc.gov/authorities/subjects/sh2002000256'
  it('takes Library of Congress headings, of either length, where the package names them', () => {
    const {concept, problems} = linked(
      {attack: {exactMatch: LCSH}, pill: {exactMatch: LONG_LCSH}},
      'lcsh',
    )
    assert.deepEqual(problems, [])
    assert.deepEqual(concept('attack').exactMatch, [LCSH])
  })
  const refuses = (name: string, uri: string, matches: MatchVocabulary | null, pattern: RegExp) =>
    it(`refuses ${name}`, () => {
      const {problems} = linked({attack: {exactMatch: uri}}, matches)
      assert.equal(problems.length, 1)
      assert.match(problems[0], pattern)
    })
  refuses(
    'a Library of Congress link where the package links to MeSH',
    LCSH,
    'mesh',
    /isn't a MeSH/,
  )
  refuses('a MeSH link where it links to the Library of Congress', MESH, 'lcsh', /isn't a Library/)
  refuses('any link where the package names no vocabulary', MESH, null, /names no vocabulary/)
  for (const uri of [
    'https://id.loc.gov/authorities/subjects/sh85059653',
    'http://id.loc.gov/authorities/subjects/sh85059653.html',
    'http://id.loc.gov/authorities/subjects/sh8505965',
    'http://id.loc.gov/authorities/names/n79021164',
    'http://id.loc.gov/authorities/childrensSubjects/sj96004815',
  ])
    refuses(`the malformed heading ${uri}`, uri, 'lcsh', /isn't a Library/)
})

const page = (body: string, front = 'title: T: a tale\nshortDescription: S\nintent: A | B') =>
  parseContent('p.md', `---\n${front}\n---\n\n${body}\n`, {intent: ['intent'], fields: ['country']})

describe('content', () => {
  it('reads front matter, headings, paragraphs and bullets, with keys fixed by position', () => {
    const {fields, intent, body, problems} = page('One.\n\n## Two\n\n- three\n- four')
    assert.deepEqual(problems, [])
    assert.equal(fields.title, 'T: a tale')
    assert.deepEqual(intent, {intent: ['A', 'B']})
    assert.deepEqual(
      body.map((b) => [b._key, b.style, b.listItem ?? null, b.children[0].text]),
      [
        ['b0', 'normal', null, 'One.'],
        ['b1', 'h2', null, 'Two'],
        ['b2', 'normal', 'bullet', 'three'],
        ['b3', 'normal', 'bullet', 'four'],
      ],
    )
  })
  it('reports what it would have to guess at', () => {
    assert.match(page('1. one').problems[0], /p\.md:7: unsupported/)
    assert.match(page('Some *emphasis*.').problems[0], /inline markup/)
    assert.match(page('One\ntwo').problems[0], /second line/)
    assert.match(page('One.', 'title: T').problems[0], /shortDescription/)
  })
})

describe('front matter fields', () => {
  it('takes the folder’s own keys, may miss them, and reports any other', () => {
    const base = 'title: T\nshortDescription: S\nintent:'
    assert.deepEqual(page('One.', base).problems, [])
    assert.deepEqual(page('One.', `${base}\ncountry: Peru`).problems, [])
    assert.match(page('One.', `${base}\ncuntry: Peru`).problems[0], /unknown front matter key/)
  })
  it('reads dates, places and references, and reports what isn’t one', () => {
    assert.deepEqual(fieldValue('place', '38.57, -7.91'), {
      value: {_type: 'geopoint', lat: 38.57, lng: -7.91},
    })
    assert.deepEqual(fieldValue({references: 'g-'}, 'one | two'), {
      value: [
        {_key: 'one', _type: 'reference', _ref: 'g-one'},
        {_key: 'two', _type: 'reference', _ref: 'g-two'},
      ],
    })
    assert.deepEqual(fieldValue('number', '12.5'), {value: 12.5})
    assert.deepEqual(fieldValue('list', 'Teens | Parents'), {value: ['Teens', 'Parents']})
    assert.deepEqual(fieldValue('links', 'Asthma <https://medlineplus.gov/asthma.html>'), {
      value: [
        {_key: 'l0', _type: 'source', title: 'Asthma', url: 'https://medlineplus.gov/asthma.html'},
      ],
    })
    assert.deepEqual(fieldValue({references: (slug) => `made-${slug}`}, 'one'), {
      value: [{_key: 'one', _type: 'reference', _ref: 'made-one'}],
    })
    assert.ok('problem' in fieldValue('number', 'ten'))
    assert.ok('problem' in fieldValue('links', 'Asthma'))
    assert.ok('problem' in fieldValue('place', '91, 0'))
    assert.ok('problem' in fieldValue('place', '12'))
    assert.ok('problem' in fieldValue('date', 'May 2026'))
  })
})

describe('shared phrases', () => {
  const text = (id: string, ...paragraphs: string[]) => ({id, paragraphs})
  it('finds the longest run of six words or more, whatever the case and punctuation', () => {
    assert.deepEqual(
      sharedPhrases([
        text('a', 'We saw the old mill, by the slow river, at dusk.'),
        text('b', 'She drew The old mill by the slow river too.'),
      ]),
      [{first: 'a', second: 'b', phrase: 'the old mill by the slow river'}],
    )
  })
  it('allows two concepts to share a definition’s form, but not a concept and a document', () => {
    const shared = 'is a form of social organization that'
    const found = sharedPhrases([
      {...text('kinship', shared), group: 'concepts'},
      {...text('hierarchy', shared), group: 'concepts'},
      text('page', shared),
    ])
    assert.deepEqual(
      found.map(({first, second}) => [first, second]),
      [
        ['kinship', 'page'],
        ['hierarchy', 'page'],
      ],
    )
  })
  it('allows a run of ordinary words that says nothing', () => {
    assert.deepEqual(
      sharedPhrases([
        text('a', 'A gold line runs at the top of the page.'),
        text('b', 'Look at the top of the page for it.'),
      ]),
      [],
    )
  })
  it('allows five words, a run across paragraphs, and a text repeating itself', () => {
    assert.deepEqual(
      sharedPhrases([
        text('a', 'the old mill by the', 'slow river', 'one two three four five six'),
        text('b', 'the old mill by the slow river'),
        text('c', 'x y z p q r', 'x y z p q r'),
      ]),
      [],
    )
  })
})
