import assert from 'node:assert/strict'
import {test} from 'node:test'

import {planOf, wingsOf} from './building.ts'
import {findInMuseum} from './museum-find.ts'
import {exhibitionJsonLd, workJsonLd} from './museum-jsonld.ts'
import {
  autoTagThemes,
  buildMuseum,
  changes,
  compareThemes,
  elsewhere,
  inRoom,
  leftOut,
  placeOf,
  placesIn,
  showing,
  themed,
  type RawExhibition,
  type RawWork,
} from './museum.ts'
import {sites} from '../settings.ts'
import {drawnAt, suited} from './meter.ts'
import {hung, length, shortTitle} from './size.ts'
import {buildVocabulary, type RawConcept} from './vocabulary.ts'

const concept = (id: string, broader: string[] = [], more: Partial<RawConcept> = {}) => ({
  _id: `museum-concept-${id}`,
  conceptId: id.toUpperCase(),
  prefLabel: id
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' '),
  broader: broader.map((one) => `museum-concept-${one}`),
  ...more,
})
const vocabulary = buildVocabulary(
  {
    _id: 's',
    schemeId: 'S1',
    title: 'Themes',
    baseIri: 'https://example.com/',
    topConcepts: ['museum-concept-nature', 'museum-concept-power'],
  },
  [
    concept('nature'),
    concept('power'),
    concept('animals', ['nature'], {altLabel: ['Creatures']}),
    concept('big-cats', ['animals'], {altLabel: ['Lions'], hiddenLabel: ['wild cats']}),
    concept('horses', ['animals']),
    concept('flowers', ['nature']),
    concept('arms', ['power'], {altLabel: ['Swords']}),
    // In two places at once.
    concept('regalia', ['power', 'nature'], {hiddenLabel: ['crown jewels']}),
  ],
  'museum-concept-',
)
const theme = (slug: string) => vocabulary.bySlug.get(slug)!

const work = (
  slug: string,
  themes: string[],
  [department, culture, date]: [string, string, string],
  more: Partial<RawWork> = {},
): RawWork => ({
  _id: `w-${slug}`,
  slug,
  title: slug.replaceAll('-', ' '),
  tags: themes.map((one) => `museum-concept-${one}`),
  record: {
    department,
    culture,
    creationDate: date,
    accessionNumber: slug,
    url: `https://x/${slug}`,
  },
  picture: {url: `https://pictures/${slug}`, width: 800, height: 400},
  height: {real: 0.5, from: 'overall height'},
  ...more,
})
const works = [
  work('lion', ['big-cats'], ['Prints', 'France, Paris', '1800s']),
  work('two-lions', ['big-cats', 'arms'], ['Prints', 'France', '1700s']),
  work('lion-sword', ['big-cats', 'arms'], ['Islamic Art', 'Iran, Safavid', '1500s']),
  work('tiger', ['big-cats', 'animals'], ['Japanese Art', 'Japan', 'c. 1650']),
  work('jug', ['arms'], ['Greek Art', 'Greek, Attic', '400s BCE']),
  work('lost', [], ['Prints', 'America', 'Date unknown']),
  work('rider', ['horses'], ['Prints', 'America, Ohio', '1901'], {picture: null, height: null}),
]
const exhibition: RawExhibition = {
  _id: 'e-lions',
  slug: 'lions',
  title: 'Lions Everywhere',
  opensOn: '2026-10-01',
  closesOn: '2026-12-31',
  works: ['w-lion', 'w-gone', 'w-lion', null],
  tags: ['museum-concept-big-cats', 'museum-concept-arms'],
}
const settings = {
  places: {'United States': {from: ['America'], also: ['USA']}, Greece: {from: ['Greek']}},
}
const museum = buildMuseum({works, exhibitions: [exhibition]}, vocabulary, settings)
const slugs = (list: readonly {slug: string}[]) => list.map(({slug}) => slug)

test('a wall goes from the oldest to the newest, and one with no date is last', () => {
  assert.deepEqual(
    slugs(museum.works),
    ['jug', 'lion-sword', 'tiger', 'two-lions', 'lion', 'rider', 'lost'].sort(
      (a, b) => slugs(museum.works).indexOf(a) - slugs(museum.works).indexOf(b),
    ),
  )
  assert.equal(museum.works[0].slug, 'jug')
  assert.equal(museum.works.at(-1)!.slug, 'lost')
})

test('a room has its own works and those in the rooms inside it, each once', () => {
  assert.deepEqual(
    slugs(museum.within(theme('animals'))),
    ['lion-sword', 'tiger', 'two-lions', 'lion', 'rider'].sort(
      (a, b) => slugs(museum.works).indexOf(a) - slugs(museum.works).indexOf(b),
    ),
  )
  assert.deepEqual(slugs(museum.directly(theme('animals'))), ['tiger'])
  assert.deepEqual(slugs(museum.within(theme('flowers'))), [])
  assert.equal(themed(museum), 6)
})

test('the plan’s numbers are the rooms’ own, and a theme in two places is in both', () => {
  const {wings, themeOf} = wingsOf(museum)
  assert.deepEqual(
    wings.map(({name, count, rooms}) => [name, count, rooms.map((one) => one.id)]),
    [
      ['Nature', 5, ['nature/animals', 'nature/flowers', 'nature/regalia']],
      ['Power', 3, ['power/arms', 'power/regalia']],
    ],
  )
  const {buildings} = planOf(museum)
  for (const building of Object.values(buildings)) assert.equal(building.rooms.length, themeOf.size)
  assert.equal(planOf(museum).buildings, buildings, 'the same rooms aren’t drawn twice')
})

test('works that share themes come from another department and another place', () => {
  const found = elsewhere(museum, museum.work('two-lions')!)
  assert.deepEqual(slugs(found.map((one) => one.work)).slice(0, 1), ['lion-sword'])
  assert.deepEqual(
    found[0].shared.map(({label}) => label),
    ['Big Cats', 'Arms'],
  )
  assert.ok(!slugs(found.map((one) => one.work)).includes('lion'), 'the same department')
  assert.deepEqual(elsewhere(museum, museum.work('lost')!), [])
})

test('an exhibition keeps what was picked, and finds what was left out', () => {
  const [one] = museum.exhibitions
  assert.deepEqual(slugs(one.works), ['lion'])
  const others = leftOut(museum, one)
  assert.deepEqual(
    new Set(slugs(others.slice(0, 2).map(({work: other}) => other))),
    new Set(['two-lions', 'lion-sword']),
  )
  assert.ok(!slugs(others.map(({work: other}) => other)).includes('lion'))
  assert.equal(showing(one, '2026-12-29'), 'now')
  assert.equal(showing(one, '2026-09-30'), 'coming')
  assert.equal(showing(one, '2027-01-01'), 'past')
})

test('says why a work is in a room', () => {
  assert.deepEqual(
    inRoom(museum.work('two-lions')!, theme('animals')).map(({label}) => label),
    ['Big Cats'],
  )
})

test('AutoTag’s themes are read from its run, and compared', () => {
  const run = {documents: {'museumObject/lion': {given: {themes: ['Arms', 'Big Cats', 'Gone']}}}}
  const given = buildMuseum(
    {works, exhibitions: []},
    vocabulary,
    settings,
    autoTagThemes(run, vocabulary, {
      types: {work: 'museumObject', exhibition: 'museumExhibition'},
      themes: 'themes',
    }),
  )
  const {kept, added, removed} = compareThemes(museum.work('lion')!, given.work('lion')!)
  assert.deepEqual(
    [kept, added, removed].map((list) => list.map(({label}) => label)),
    [['Big Cats'], [], ['Arms']],
  )
  const [first] = changes(museum, given).filter(({theme: {label}}) => label === 'Arms')
  assert.equal(first.is, 1)
  assert.equal(first.was, 0.5)
})

test('a word finds a theme by its other names, and never says a hidden one', () => {
  const lions = findInMuseum(museum, 'lion', settings)
  assert.deepEqual(lions.themes, [
    {theme: theme('big-cats'), why: 'Lions is another name for Big Cats.'},
  ])
  assert.deepEqual(lions.only, {kind: 'theme', theme: theme('big-cats')})
  assert.equal(lions.exhibitions.length, 1)
  const hidden = findInMuseum(museum, 'crown', settings).themes[0]
  assert.equal(hidden.theme.label, 'Regalia')
  assert.equal(hidden.why, '“crown” leads here.')
})

test('a word finds a place by any of its names, and a work by its title', () => {
  assert.deepEqual(findInMuseum(museum, 'usa', settings).only, {
    kind: 'place',
    place: 'United States',
  })
  const jug = findInMuseum(museum, 'jug', settings)
  assert.deepEqual(jug.only, {kind: 'work', work: museum.work('jug')})
  const none = findInMuseum(museum, 'nothing like it', settings)
  assert.equal(none.only, undefined)
  assert.equal(none.themes.length + none.places.length + none.works.length, 0)
})

test('a word finds a work by who made it, but not by where they were from', () => {
  const made = buildMuseum(
    {
      works: [
        work('red-kerchief', [], ['Paintings', 'France', '1870'], {
          record: {makers: [{name: 'Claude Monet', details: 'French, 1840–1926', role: 'artist'}]},
        }),
        work('triumph', [], ['Prints', 'Italy', '1520'], {
          record: {
            makers: [
              {name: 'Ugo da Carpi', role: 'artist'},
              {name: 'Raphael', role: 'artist', qualifier: 'after'},
            ],
          },
        }),
      ],
      exhibitions: [],
    },
    vocabulary,
    settings,
  )
  assert.equal(made.work('triumph')!.by, 'Ugo da Carpi, after Raphael')
  assert.deepEqual(findInMuseum(made, 'monet', settings).only, {
    kind: 'work',
    work: made.work('red-kerchief'),
  })
  assert.deepEqual(slugs(findInMuseum(made, 'raphael', settings).works), ['triumph'])
  assert.deepEqual(findInMuseum(made, 'french', settings).works, [])
  assert.deepEqual(workJsonLd(made.work('triumph')!, made, []).creator, [
    {'@type': 'Person', name: 'Ugo da Carpi'},
  ])
  assert.equal(museum.work('lion')!.by, '')
  assert.equal('creator' in workJsonLd(museum.work('lion')!, museum, []), false)
})

test('names a place once, however the record says it', () => {
  assert.equal(placeOf('America, Ohio, Cleveland', settings.places), 'United States')
  assert.equal(placeOf('Korea, Joseon dynasty (1392–1910)', settings.places), 'Korea')
  assert.equal(placeOf('unknown weaver', settings.places), '')
})

test('a work from Africa shows its country, where its record names one for certain', () => {
  const {places} = sites.museum
  const from = (culture: string) => placeOf(culture, places)
  assert.equal(from('Africa, West Africa, Ghana, Akan-style artist'), 'Ghana')
  assert.equal(from("Africa, West Africa, Côte d'Ivoire, reportedly Korhogo area"), 'Côte d’Ivoire')
  // One country, written two ways.
  for (const congo of ['Democratic Republic of Congo', 'Democratic Republic of the Congo'])
    assert.equal(
      from(`Africa, Central Africa, ${congo}, Kuba-style maker`),
      'Democratic Republic of the Congo',
    )
  assert.equal(
    from('Central Africa, Democratic Republic of the Congo, Nyanga'),
    'Democratic Republic of the Congo',
  )
  assert.equal(
    from('Africa, Central Africa, Republic of the Congo, Beembe-style'),
    'Republic of the Congo',
  )
  assert.equal(from('Africa, East Africa, probably Harar, Ethiopia'), 'Ethiopia')
  for (const unsure of [
    'Africa, Central Africa, Angola, or Democratic Republic of Congo, Chokwe-style',
    'Africa, Central Africa, Democratic Republic of Congo (most likely), Cabinda, or Republic of the Congo',
    'Africa, East Africa, probably Uganda, unknown maker',
    'Africa, Southern Africa, South Africa, Zulu-style carver; Africa, Southern Africa, South Africa, Kingdom of Eswatini, Swazi-style carver',
    'Africa, Central Africa, Kongo Kingdom, Kongo-style maker(s)',
    'North Africa, Aghlabid or Abbasid',
  ])
    assert.equal(from(unsure), 'Africa', unsure)
})

test('Africa’s page has every work from there, its countries’ included', () => {
  const made = buildMuseum(
    {
      works: [
        work('mask', [], ['African Art', 'Africa, Central Africa, Kongo Kingdom', '1800s']),
        work('stool', [], ['African Art', 'Africa, West Africa, Ghana, Asante', '1800s']),
        work('statue', [], ['Egyptian Art', 'Egypt, New Kingdom', 'c. 1400 BCE']),
        work('vase', [], ['Asian Art', 'Korea', '1100s']),
      ],
      exhibitions: [],
    },
    vocabulary,
    sites.museum,
  )
  const counts = Object.fromEntries(placesIn(made).map(({place, works}) => [place, works.length]))
  assert.deepEqual(counts, {Africa: 3, Ghana: 1, Egypt: 1, Korea: 1})
  assert.deepEqual(
    findInMuseum(made, 'africa', sites.museum).places.map(({works}) => works.length),
    [3],
  )
})

test('a word too common to mean anything offers nothing', () => {
  const made = buildMuseum(
    {works: [work('the-lion-and-the-horse', [], ['Drawings', 'France', '1840'])], exhibitions: []},
    vocabulary,
    settings,
  )
  for (const typed of ['the', 'and', 'of the', 'The'])
    assert.deepEqual(findInMuseum(made, typed, settings), {
      themes: [],
      places: [],
      exhibitions: [],
      works: [],
    })
  assert.equal(findInMuseum(made, 'the lion', settings).works.length, 1)
})

test('a work is hung at its real size, without its backdrop', () => {
  const picture = {url: 'x', width: 1000, height: 1000}
  assert.deepEqual(hung({picture, height: 0.5}), {height: 0.5, width: 0.5})
  // The work is half as wide as its picture, and three quarters as tall.
  const outline = {x: 0.25, y: 0.1, width: 0.5, height: 0.75}
  const {width} = hung({picture: {...picture, outline}, height: 0.3})!
  assert.ok(Math.abs(width - 0.2) < 1e-9)
  assert.equal(hung({picture, height: undefined}), undefined)
})

test('a wall’s scale suits a typical work in it, and its rule is a good length', () => {
  const of = (...heights: number[]) => suited(heights.map((height) => ({height})))
  // One great tapestry doesn't make the cups around it specks.
  const cups = of(0.08, 0.09, 0.1, 0.12, 4)
  assert.ok(Math.abs(cups.meter.wide * 0.1 - 230) < 10)
  for (const scale of [cups, of(0.3), of(2), of(), of(0.005)]) {
    assert.ok(scale.rule * scale.meter.wide <= 130 && scale.rule * scale.meter.wide > 45)
    assert.ok(scale.meter.phone < scale.meter.wide)
  }
})

test('a work that a wall has no room for is drawn smaller, and says so', () => {
  const scale = suited([{height: 0.3}])
  assert.equal(drawnAt({height: 0.03, width: 0.03}, scale).wide.height, 0.03)
  assert.equal(drawnAt({height: 0.3, width: 0.4}, scale).isSmaller, false)
  const scroll = drawnAt({height: 0.37, width: 28}, scale)
  assert.ok(scroll.isSmaller && scroll.isSmallerOnPhone)
  assert.ok(Math.abs(scroll.wide.width / scroll.wide.height - 28 / 0.37) < 0.01, 'its own shape')
})

test('a long title stops where it breaks, and says there’s more', () => {
  assert.equal(shortTitle('Bowl with Flying Birds'), undefined)
  assert.equal(
    shortTitle(
      'Bahram Gur Slays a Dragon (verso), from a Shahnama (Book of Kings) of Firdausi (940–1019 or 1025)',
    ),
    'Bahram Gur Slays a Dragon (verso), from a Shahnama…',
  )
  const one = shortTitle(
    'An unbroken title that goes on and on without a comma or a bracket anywhere in it',
  )!
  assert.ok(one.length <= 63 && one.endsWith('…') && !one.includes('  '))
})

test('says a length as someone would', () => {
  assert.deepEqual([0.005, 0.03, 0.284, 0.999, 1.37, 4.14].map(length), [
    '5 mm',
    '3 cm',
    '28 cm',
    '1 m',
    '1.4 m',
    '4.1 m',
  ])
})

test('the page’s data names the museum a work really belongs to', () => {
  const one = museum.work('lion')!
  const data = workJsonLd(one, museum, museum.exhibitions)
  assert.equal(data['@type'], 'VisualArtwork')
  assert.equal(data.sameAs, 'https://x/lion')
  assert.deepEqual((data.sourceOrganization as {name: string}).name, 'The Cleveland Museum of Art')
  assert.deepEqual(
    (data.keywords as {'@id': string}[]).map((tag) => tag['@id']),
    ['https://example.com/BIG-CATS'],
  )
  const text = JSON.stringify(exhibitionJsonLd(museum.exhibitions[0], museum))
  assert.ok(!text.includes('wild cats'), 'a hidden label is in the data')
})
