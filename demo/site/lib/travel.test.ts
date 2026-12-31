import assert from 'node:assert/strict'
import {test} from 'node:test'

import {sites} from '../settings.ts'
import {photoOf, pictureAt, pictureSet} from './photo.ts'
import {guide, image, rawTravel, story, travelOf} from './travel-fixture.ts'
import {findOffers, whyChosen} from './travel-find.ts'
import {guideJsonLd, storyJsonLd, termJsonLd} from './travel-jsonld.ts'
import {
  alike,
  autoTagTravelTags,
  buildTravel,
  buildVocabularies,
  compareTravelTags,
  storiesOf,
} from './travel.ts'
import {
  choiceParams,
  drops,
  fitting,
  monthOptions,
  readChoices,
  said,
  termOptions,
  type Choices,
} from './year.ts'

const travel = travelOf(
  [
    guide('inca-walk', 'May to September', {for: ['hiking'], how: ['trail-care', 'fair-work']}),
    guide(
      'winter-path',
      'November to February',
      {for: ['hiking'], how: ['trail-care']},
      {
        country: 'United States',
        region: 'Maine',
      },
    ),
    guide(
      'river-ride',
      'May',
      {for: ['cycling'], how: ['slow-travel']},
      {
        country: 'Côte d’Ivoire',
        region: 'Tanda',
      },
    ),
    guide('night-trains', 'Summer', {}, {country: 'Austria', region: 'Vienna'}),
  ],
  [
    story('old-boots', '2026-01-05', {for: ['hiking']}, ['inca-walk', 'gone', 'inca-walk']),
    story('new-boots', '2026-06-05', {how: ['fair-work']}, ['winter-path']),
  ],
)
const slugs = (list: readonly {slug: string}[]) => list.map(({slug}) => slug)
const term = (slug: string) => travel.concept(slug)!
const {countryNames} = sites.travel
const offers = (typed: string, chosen: Choices = {}) =>
  findOffers(travel, typed, {chosen, countryNames})

test('guides run in the order of the year, and stories from the newest', () => {
  assert.deepEqual(slugs(travel.guides), ['river-ride', 'inca-walk', 'winter-path', 'night-trains'])
  assert.deepEqual(slugs(travel.stories), ['new-boots', 'old-boots'])
})

test('a story’s guides are the ones that are there, once each', () => {
  assert.deepEqual(slugs(travel.story('old-boots')!.guides), ['inca-walk'])
  assert.deepEqual(slugs(storiesOf(travel, travel.guide('winter-path')!)), ['new-boots'])
})

test('a guide has to fit every choice', () => {
  assert.deepEqual(slugs(fitting(travel, {when: 4})), ['river-ride', 'inca-walk'])
  assert.deepEqual(slugs(fitting(travel, {when: 4, for: term('hiking')})), ['inca-walk'])
  assert.deepEqual(slugs(fitting(travel, {for: term('hiking'), how: term('slow-travel')})), [])
  assert.deepEqual(slugs(fitting(travel, {in: 'United States', when: 0})), ['winter-path'])
  assert.equal(fitting(travel, {}).length, 4)
})

test('each option’s count is what choosing it would leave, in place of its own kind', () => {
  const months = monthOptions(travel, {for: term('hiking'), when: 0})
  assert.deepEqual(
    months.map(({count}) => count),
    [1, 1, 0, 0, 1, 1, 1, 1, 1, 0, 1, 1],
  )
  assert.equal(months.find(({isChosen}) => isChosen)?.value, 0)
  const how = termOptions(travel, {for: term('hiking')}, 'how')
  assert.deepEqual(
    how.map(({value, count}) => `${value.slug} ${count}`),
    ['trail-care 2', 'fair-work 1', 'slow-travel 0'],
  )
})

test('the address holds the choices, and gives them back', () => {
  const choices = {when: 9, for: term('hiking'), how: term('fair-work'), in: 'Côte d’Ivoire'}
  const params = choiceParams(choices)
  assert.deepEqual(params, {when: 'october', for: 'hiking', how: 'fair-work', in: 'cote-d-ivoire'})
  assert.deepEqual(readChoices(params, travel), {choices, unknown: []})
  // January is month 0, and still a choice.
  assert.deepEqual(readChoices({when: 'january'}, travel).choices, {when: 0})
})

test('an address that asks for what isn’t there says so', () => {
  assert.deepEqual(readChoices({when: 'smarch', for: 'trail-care', in: 'narnia'}, travel), {
    choices: {},
    unknown: ['smarch', 'trail-care', 'narnia'],
  })
})

test('when nothing fits, it says what to let go of, and what that would give', () => {
  const choices = {when: 0, for: term('hiking'), how: term('fair-work')}
  assert.deepEqual(
    drops(travel, choices).map(({drop, count}) => [drop.join(), count]),
    [
      ['when', 1],
      ['how', 1],
    ],
  )
  // No one is enough here, so it takes two.
  assert.deepEqual(
    drops(travel, {when: 2, for: term('stargazing'), in: 'Peru'}).map(({drop}) => drop.join()),
    ['when,for'],
  )
})

test('the choices read as English', () => {
  assert.equal(
    said({for: term('hiking'), how: term('trail-care'), in: 'Peru', when: 9}),
    'for Hiking with Trail Care in Peru in October',
  )
  assert.equal(said({in: 'United States'}), 'in the United States')
  assert.equal(said({}), '')
})

test('a typed word finds a term by its other name, and says why', () => {
  const {choices, only} = offers('trekking')
  assert.equal(choices[0].why, 'Trekking is another name for Hiking.')
  assert.equal(choices[0].count, 2)
  assert.equal(only, choices[0])
  assert.equal(whyChosen(offers('trekking'), 'trekking', {for: term('hiking')}), choices[0].why)
  assert.equal(whyChosen(offers('trekking'), 'trekking', {for: term('cycling')}), undefined)
})

test('a hidden name finds its term and is never said', () => {
  const found = offers('hikeing')
  assert.equal(found.choices[0].name, 'Hiking')
  assert.equal(found.choices[0].why, undefined)
  assert.equal(whyChosen(found, 'hikeing', {for: term('hiking')}), '“hikeing” found Hiking.')
})

test('a typed word finds countries, by what people call them, months, and guides', () => {
  assert.equal(offers('usa').choices[0].name, 'United States')
  assert.equal(offers('usa').choices[0].why, 'The guides call it the United States.')
  assert.equal(offers('per').choices[0].name, 'Peru')
  assert.equal(offers('october').choices[0].name, 'October')
  assert.deepEqual(
    offers('night train').guides.map(({guide: one}) => one.slug),
    ['night-trains'],
  )
  assert.deepEqual(offers('maine').guides[0].why, 'In Maine.')
  // Two letters have to be a whole name.
  assert.equal(offers('us').choices.length, 1)
  assert.equal(offers('pe').choices.length, 0)
})

test('some of the words isn’t enough', () => {
  assert.deepEqual(offers('eco travel'), {choices: [], guides: []})
})

test('Enter chooses only what a word has to mean, and what leaves something', () => {
  // A whole name wins over a guide that has the word in its title.
  assert.ok(offers('walk').only === undefined)
  assert.ok(offers('walking').only)
  assert.deepEqual(offers('night train').only, {guide: travel.guide('night-trains')})
  const cyclingInJanuary = offers('cycling', {when: 0})
  assert.equal(cyclingInJanuary.only, undefined)
  assert.deepEqual([cyclingInJanuary.choices[0].count, cyclingInJanuary.choices[0].alone], [0, 1])
})

test('the guides most alike share the most tags, and then the rarest', () => {
  const some = travelOf([
    guide('a', 'May', {for: ['hiking', 'stargazing'], how: ['trail-care']}),
    guide('two', 'May', {for: ['hiking'], how: ['trail-care']}),
    guide('common', 'May', {for: ['hiking']}),
    guide('rare', 'May', {for: ['stargazing']}),
    guide('none', 'May', {for: ['cycling']}),
  ])
  const near = alike(some, some.guide('a')!)
  assert.deepEqual(
    near.map(({guide: one}) => one.slug),
    ['two', 'rare', 'common'],
  )
  assert.deepEqual(
    near[0].shared.map(({label}) => label),
    ['Hiking', 'Trail Care'],
  )
  assert.equal(alike(some, some.guide('a')!, 1).length, 1)
})

test('AutoTag’s tags are read by label, in their own vocabulary', () => {
  const raw = rawTravel([guide('a', 'May', {for: ['hiking'], how: ['fair-work']})])
  const known = buildVocabularies(raw, sites.travel)
  const given = {interests: ['Cycling', 'Fair Work', 'Gone'], practices: ['Fair Work']}
  const run = {documents: {'travelGuide/a': {given}}} as never
  const tagsOf = autoTagTravelTags(run, known, sites.travel)
  const [reviewed, autotag] = [buildTravel(raw, known), buildTravel(raw, known, tagsOf)]
  const {kept, added, removed} = compareTravelTags(reviewed.guides[0], autotag.guides[0])
  assert.deepEqual(
    [kept, added, removed].map((list) => list.map(({label}) => label).join()),
    ['Fair Work', 'Hiking', 'Cycling'],
  )
})

test('a photograph is asked for at the size it’s shown, and never larger than it is', () => {
  const photo = photoOf(image)!
  assert.equal(pictureAt(photo, 480), `${image.url}?w=480&fit=max&auto=format&q=70`)
  assert.equal(new URL(pictureAt(photo, 4000)).searchParams.get('w'), '1900')
  const widths = (least: number, most: number) =>
    pictureSet(photo, [least, most])
      .match(/\d+w(?=,|$)/g)!
      .join()
  assert.equal(widths(180, 500), '180w,270w,400w,600w')
  assert.equal(widths(500, 4000), '600w,900w,1300w,1900w')
  assert.equal(photo.alt, 'A place, from above')
  assert.deepEqual(photo.focus, {x: 0.3, y: 0.65})
  assert.deepEqual(photo.credit, {
    author: 'Ann Other',
    license: 'CC BY-SA 4.0',
    licenseUrl: image.licenseUrl,
    page: image.sourceUrl,
  })
})

test('one an editor has cropped shows only what they kept, and the same place in it', () => {
  const crop = {left: 0.2, right: 0.3, top: 0, bottom: 0.25}
  const photo = photoOf({...image, crop})!
  const asked = new URL(pictureAt(photo, 4000)).searchParams
  assert.deepEqual([asked.get('rect'), asked.get('w')], ['380,0,950,900', '950'])
  assert.deepEqual(photo.focus, {x: 0.2, y: 0.87})
  // A hotspot outside what was kept is as near as it can be, and with none it's the middle.
  assert.deepEqual(photoOf({...image, crop, hotspot: {x: 0, y: 1}})!.focus, {x: 0, y: 1})
  assert.deepEqual(photoOf({...image, crop, hotspot: null})!.focus, {x: 0.5, y: 0.5})
  assert.equal(
    photoOf({...image, crop: {left: 0, right: 0, top: 0, bottom: 0}})!.kept.isWhole,
    true,
  )
})

test('a guide with no photograph has none, and its credit says only what’s known', () => {
  assert.equal(photoOf(null), undefined)
  assert.equal(photoOf({alt: 'A place', credit: 'Ann Other'}), undefined)
  assert.deepEqual(photoOf({url: image.url, width: 10, height: 10})!.credit, {author: ''})
})

test('the data says where a place is apart from its tags', () => {
  const some = travelOf(
    [guide('a', 'May', {for: ['hiking']}, {location: {lat: -13, lng: -72}})],
    [story('b', '2026-01-05', {how: ['fair-work']}, ['a'])],
  )
  const data = guideJsonLd(some.guides[0], some) as Record<string, any>
  assert.equal(data.about['@type'], 'Place')
  assert.deepEqual(data.about.geo, {'@type': 'GeoCoordinates', latitude: -13, longitude: -72})
  assert.deepEqual(
    data.keywords.map((one: any) => one['@id']),
    ['https://example.com/travel/HIKING'],
  )
  const told = storyJsonLd(some.stories[0], some) as Record<string, any>
  assert.deepEqual([told.author.name, told.datePublished], ['A Writer', '2026-01-05'])
  assert.equal(told.mentions[0]['@id'], '/guides/a')
  const hiking = some.concept('hiking')!
  assert.ok(!JSON.stringify(termJsonLd(hiking, some, some.guides, [])).includes('hikeing'))
})
