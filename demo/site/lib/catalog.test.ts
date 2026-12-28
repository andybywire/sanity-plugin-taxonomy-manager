import assert from 'node:assert/strict'
import {test} from 'node:test'

import {buildCatalog, compareItemTags, handLink, type Catalog, type RawItem} from './catalog.ts'
import {mapJsonLd} from './catalog-jsonld.ts'
import {
  joinedBySubject,
  joinedReason,
  MAP_LIMIT,
  mapAroundItem,
  mapAroundSubject,
} from './connections.ts'
import {evidenceReason, findExperts} from './experts.ts'
import {buildVocabulary, type RawConcept} from './vocabulary.ts'

const concept = (id: string, broader: string[] = [], more: Partial<RawConcept> = {}) => ({
  _id: `c-${id}`,
  conceptId: id.toUpperCase(),
  prefLabel: id[0].toUpperCase() + id.slice(1),
  broader: broader.map((parent) => `c-${parent}`),
  ...more,
})
const vocabulary = buildVocabulary(
  {
    _id: 's',
    schemeId: 'S1',
    title: 'Subjects',
    baseIri: 'https://example.com/',
    topConcepts: ['c-science', 'c-methods'],
  },
  [
    concept('science'),
    concept('methods'),
    concept('water', ['science'], {
      altLabel: ['Hydrology'],
      hiddenLabel: ['hidrology'],
      related: ['c-rocks'],
    }),
    concept('lakes', ['water']),
    concept('rocks', ['science']),
    concept('music', ['science']),
    concept('surveys', ['methods'], {altLabel: ['Polling']}),
  ],
  'c-',
)
const kind = (type: string, tags: [string, string][], more: object = {}) => ({
  type,
  path: `/${type}s`,
  names: [type, `${type}s`] as const,
  tags: tags.map(([field, label]) => ({field, label, says: `${label}: {subject}` as const})),
  hasPrimary: false,
  facts: [],
  ...more,
})
const settings = {
  methods: 'METHODS',
  kinds: {
    program: kind(
      'program',
      [
        ['primary', 'Primary'],
        ['also', 'Also'],
      ],
      {hasPrimary: true},
    ),
    course: kind('course', [['subjects', 'Subject']]),
    person: kind('person', [
      ['expertise', 'Expertise'],
      ['methods', 'Method'],
    ]),
  },
}
const item = (
  slug: string,
  tags: Record<string, string[]>,
  links: string[] = [],
  facts = {},
): RawItem => ({
  _id: slug,
  slug,
  title: slug,
  tags: Object.fromEntries(
    Object.entries(tags).map(([field, ids]) => [field, ids.map((id) => `c-${id}`)]),
  ),
  links,
  facts,
})

/** Ann teaches Wells, which Geology lists. Bo and Tides share only a subject with them. */
const raw = {
  program: [
    item('geology', {primary: ['rocks'], also: ['water']}, ['wells', 'gone']),
    item('tides', {primary: ['water']}),
  ],
  course: [
    item('wells', {subjects: ['water']}, ['ann']),
    item('songs', {subjects: ['music']}, ['cy']),
  ],
  person: [
    item('ann', {expertise: ['water', 'rocks'], methods: ['surveys']}, [], {department: 'Earth'}),
    item('bo', {expertise: ['lakes']}, [], {department: 'Air'}),
    item('cy', {expertise: ['music'], methods: ['surveys']}, [], {department: 'Arts'}),
    item('di', {expertise: ['rocks']}, [], {department: 'Earth'}),
  ],
}
const catalog: Catalog = buildCatalog(vocabulary, raw, settings)
const find = (kindOf: 'program' | 'course' | 'person', slug: string) => catalog.find(kindOf, slug)!

test('links run both ways, and one to something missing is dropped', () => {
  assert.deepEqual(find('program', 'geology').lists, [find('course', 'wells')])
  assert.deepEqual(find('course', 'wells').listedBy, [find('program', 'geology')])
  assert.deepEqual(find('person', 'ann').listedBy, [find('course', 'wells')])
})

test('a primary tag is the first field’s, and only where the kind has one', () => {
  assert.equal(find('program', 'geology').primary?.label, 'Rocks')
  assert.equal(find('course', 'wells').primary, undefined)
})

test('a hand link is direct, or through one item, and no farther', () => {
  assert.deepEqual(handLink(find('course', 'wells'), find('person', 'ann')), {})
  assert.deepEqual(handLink(find('program', 'geology'), find('person', 'ann')), {
    through: find('course', 'wells'),
  })
  assert.equal(handLink(find('program', 'tides'), find('person', 'ann')), null)
})

test('joined by subject leaves out whatever is linked by hand', () => {
  const joined = joinedBySubject(catalog, find('person', 'ann'))
  const slugs = joined.map((one) => one.item.slug)
  assert.ok(slugs.includes('tides'))
  assert.ok(!slugs.includes('wells') && !slugs.includes('geology'))
})

test('a shared subject comes before a narrower one, and that before a shared method', () => {
  const slugs = joinedBySubject(catalog, find('person', 'ann')).map((one) => one.item.slug)
  assert.ok(slugs.indexOf('tides') < slugs.indexOf('bo'))
  assert.ok(slugs.indexOf('bo') < slugs.indexOf('cy'))
})

test('top subjects join nothing, and neither do two under the same broader one', () => {
  assert.deepEqual(
    joinedBySubject(catalog, find('course', 'songs')).map((one) => one.item.slug),
    [],
  )
})

test('a reason says how the two subjects meet', () => {
  const byName = (slug: string) =>
    joinedReason(
      joinedBySubject(catalog, find('person', 'ann')).find((one) => one.item.slug === slug)!,
    )
  assert.equal(byName('tides'), 'Primary: Water too')
  assert.equal(byName('bo'), 'Expertise: Lakes, narrower than Water')
})

test('a map stays in its limit, links every place and gives each link a reason', () => {
  for (const map of [
    ...catalog.articles.map((one) => mapAroundItem(catalog, one)),
    ...vocabulary.concepts.map((one) => mapAroundSubject(catalog, one)),
  ]) {
    const nodes = map.groups.flatMap((group) => group.nodes)
    assert.ok(nodes.length < MAP_LIMIT)
    for (const {id} of nodes)
      assert.ok(
        map.links.some(({to}) => to === id),
        id,
      )
    for (const {reason} of map.links) assert.ok(reason)
  }
})

test('a map around a subject has the hand links between its items', () => {
  const {links} = mapAroundSubject(catalog, vocabulary.byLabel.get('Water')!)
  const byHand = links.filter((link) => link.kind === 'hand').map(({from, to}) => `${from} ${to}`)
  assert.deepEqual(byHand.sort(), ['course/wells person/ann', 'program/geology course/wells'])
})

test('a map’s claim names two people that no course joins, in different departments', () => {
  const surveys = mapAroundSubject(catalog, vocabulary.byLabel.get('Surveys')!)
  assert.match(surveys.claim, /^(ann and cy|cy and ann) are in different departments/)
})

test('a map’s data has its places and nothing else', () => {
  const map = mapAroundItem(catalog, find('person', 'ann'))
  const data = mapJsonLd(map, catalog, {name: 'U', welcome: ''}, '/m', ({slug}) => `/${slug}`)
  const [, ...graph] = data['@graph'] as {'@id': string}[]
  assert.equal(graph.length, 1 + map.groups.flatMap(({nodes}) => nodes).length)
})

test('experts come by subject, then a narrower one, a related one, and by teaching', () => {
  const {experts} = findExperts(catalog, 'hydrology')
  assert.deepEqual(
    experts.map(({person, step}) => [person.slug, step]),
    [
      ['ann', 'same'],
      ['bo', 'narrower'],
      ['di', 'related'],
    ],
  )
  assert.equal(evidenceReason(experts[2].evidence[0]), 'Expertise: Rocks, related to Water')
})

test('an expert has to meet every part of a search', () => {
  const slugs = (query: string) =>
    findExperts(catalog, query).experts.map(({person}) => person.slug)
  assert.deepEqual(slugs('polling'), ['ann', 'cy'])
  assert.deepEqual(slugs('water polling'), ['ann'])
  assert.deepEqual(slugs('dentistry'), [])
  assert.deepEqual(slugs(''), [])
})

test('comparing tags tells one field from another', () => {
  const [water, rocks] = find('person', 'ann').tags
  const moved = {...water, field: 'methods', label: 'Method'}
  assert.deepEqual(compareItemTags([water, rocks], [water, moved]), {
    kept: [water],
    added: [rocks],
    removed: [moved],
  })
})

test('what two items share is said before how close their other subjects are', () => {
  const [link] = joinedBySubject(catalog, find('person', 'ann')).filter(
    ({item: {slug}}) => slug === 'cy',
  )
  assert.equal(link.kind, 'shared')
  assert.equal(
    joinedReason({...link, also: [vocabulary.byLabel.get('Water')!]}),
    'Method: Surveys too. Shares Water as well',
  )
})
