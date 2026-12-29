import assert from 'node:assert/strict'
import {test} from 'node:test'

import {bestFor, framing, GREAT, greatWorks, largeUrl, picturesFor, shuffled} from './front.ts'
import {buildMuseum, type RawWork} from './museum.ts'
import {buildVocabulary} from './vocabulary.ts'

const vocabulary = buildVocabulary(
  {_id: 's', schemeId: 'S', title: 'Themes', topConcepts: ['c-nature']},
  [
    {_id: 'c-nature', conceptId: 'N', prefLabel: 'Nature'},
    {_id: 'c-animals', conceptId: 'A', prefLabel: 'Animals', broader: ['c-nature']},
    {_id: 'c-birds', conceptId: 'B', prefLabel: 'Birds', broader: ['c-animals']},
  ],
  'c-',
)
const work = (slug: string, tags: string[], type: string, width = 1000): RawWork => ({
  _id: slug,
  slug,
  title: slug,
  tags: tags.map((one) => `c-${one}`),
  record: {objectType: type},
  picture: {url: `https://x/${slug}_web.jpg`, width, height: 1000},
})
const museum = buildMuseum(
  {
    works: [
      work('page-of-text', ['animals'], 'Bound Volume'),
      work('long-scroll', ['animals'], 'Painting', 20_000),
      work('frog', ['animals'], 'Sculpture'),
      work('hen', ['birds'], 'Sculpture'),
      {...work('unseen', ['birds'], 'Painting'), picture: null},
      work(GREAT[0].work, ['birds'], 'Painting'),
      work(GREAT[1].work, [], 'Painting'),
    ],
    exhibitions: [],
  },
  vocabulary,
  {places: {}},
)
const [nature, animals, birds] = ['nature', 'animals', 'birds'].map((one) =>
  vocabulary.bySlug.get(one)!,
)

test('a picture that shows its theme at a glance comes before a page of text or a sliver', () => {
  const [first, ...rest] = bestFor(museum, animals).map(({slug}) => slug)
  assert.equal(first, 'frog')
  assert.ok(rest.indexOf('page-of-text') >= 0)
  assert.ok(!bestFor(museum, birds).some(({slug}) => slug === 'unseen'), 'it has no picture')
})

test('no picture is used twice, and none that’s on the page already', () => {
  const great = museum.work(GREAT[0].work)!
  const pictures = picturesFor(museum, [nature, animals, birds], new Set([great]))
  const used = [...pictures.values()]
  assert.equal(new Set(used).size, used.length)
  assert.ok(!used.includes(great))
  // The one with the least to choose from chooses first.
  assert.equal(pictures.get(birds)?.slug, 'hen')
  assert.equal(pictures.size, 3)
})

test('a great work needs a theme to go in by', () => {
  assert.deepEqual(
    greatWorks(museum).map(({work: {slug}}) => slug),
    [GREAT[0].work],
  )
})

test('every great work keeps something that’s within its picture', () => {
  assert.equal(new Set(GREAT.map((one) => one.work)).size, GREAT.length)
  for (const {work: slug, keep, keepNarrow, within = {x: 0, y: 0, width: 1, height: 1}} of GREAT)
    for (const part of [keep, ...(keepNarrow ? [keepNarrow] : [])]) {
      assert.ok(part.x >= within.x && part.y >= within.y, slug)
      assert.ok(part.x + part.width <= within.x + within.width + 0.001, slug)
      assert.ok(part.y + part.height <= within.y + within.height + 0.001, slug)
    }
})

test('framing is measured within the margins', () => {
  const {shape, wide} = framing(
    {
      work: 'x',
      doors: 'left',
      within: {x: 0.1, y: 0, width: 0.8, height: 1},
      keep: {x: 0.4, y: 0.2, width: 0.2, height: 0.2},
    },
    {url: 'x', width: 1000, height: 500},
  )
  assert.equal(shape, 1.6)
  assert.ok(Math.abs(wide.x - 0.5) < 1e-9)
  assert.ok(Math.abs(wide.y - 0.3) < 1e-9)
})

test('the large picture is the same one under another name', () => {
  assert.equal(
    largeUrl({url: 'https://x/1/1_web.jpg', width: 1, height: 1}),
    'https://x/1/1_print.jpg',
  )
})

test('the collection is mixed the same way every time', () => {
  const once = shuffled(museum.works).map(({slug}) => slug)
  assert.deepEqual(
    once,
    shuffled(museum.works.toReversed()).map(({slug}) => slug),
  )
  assert.ok(!once.includes('unseen'))
})
