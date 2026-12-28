import assert from 'node:assert/strict'
import {test} from 'node:test'

import {QUESTIONS, sites} from '../settings.ts'
import {guidesBeside, nextStep, othersLike} from './alongside.ts'
import {findCollections, findTerms} from './find.ts'
import {contradictsItsList, scentOf} from './scents.ts'
import {
  countNoScent,
  drops,
  fitting,
  fittingGuides,
  optionsFor,
  readSentence,
  sentenceParams,
} from './sentence.ts'
import {guide, product, rawShop, shopOf} from './shop-fixture.ts'
import {
  autoTagShopTags,
  buildShop,
  buildVocabularies,
  compareShopTags,
  plainText,
  tagFor,
} from './shop.ts'

const shop = shopOf(
  [
    product('shea-balm', {help: ['dry-skin'], made: ['shea-butter'], step: ['moisturize']}),
    product(
      'shea-soap',
      {
        help: ['dry-skin'],
        made: ['coconut-oil', 'shea-butter'],
        stand: ['fragrance-free'],
        step: ['cleanse'],
      },
      {ingredientList: 'Coconut oil, shea butter'},
    ),
    product(
      'coconut-stick',
      {help: ['body-odor'], made: ['coconut-oil'], stand: ['refillable'], step: ['deodorize']},
      {ingredientList: 'Coconut oil, lavender essential oil'},
    ),
    product('plain-bar', {help: ['body-odor'], step: ['cleanse']}),
    product('steel-dish', {}, {kind: 'Tools and Accessories'}),
  ],
  [
    guide('winter-skin', {help: ['dry-skin'], made: ['shea-butter']}, ['shea-balm']),
    guide('about-refills', {stand: ['refillable']}),
  ],
)
const read = (params: Record<string, string>) => readSentence(params, shop).sentence
const slugs = (list: readonly {slug: string}[]) => list.map(({slug}) => slug)
const count = (
  params: Record<string, string>,
  question: (typeof QUESTIONS)[number],
  slug: string,
) =>
  optionsFor(shop, read(params), question)
    .flatMap(({top, options}) => (top ? [top, ...options] : options))
    .find(({concept}) => concept.slug === slug)?.count

test('an address and a sentence say the same thing, both ways', () => {
  const params = {help: 'dry-skin', step: 'cleanse', scent: 'none'}
  assert.deepEqual(sentenceParams(read(params)), params)
  assert.deepEqual(sentenceParams(read({})), {})
})

test('an address that names something else leaves the blank empty, and says so', () => {
  const {sentence, unknown} = readSentence({help: 'gremlins', made: 'dry-skin'}, shop)
  assert.deepEqual(sentenceParams(sentence), {})
  assert.deepEqual(unknown, ['gremlins', 'dry-skin'])
})

test('a broader concept takes in its narrower ones, and a narrower one only itself', () => {
  assert.deepEqual(slugs(fitting(shop, read({made: 'oils-butters'}))).sort(), [
    'coconut-stick',
    'shea-balm',
    'shea-soap',
  ])
  assert.deepEqual(slugs(fitting(shop, read({made: 'coconut-oil'}))).sort(), [
    'coconut-stick',
    'shea-soap',
  ])
})

test('what a product is most about comes first', () => {
  // Shea is the soap's second ingredient, and the balm's first.
  assert.deepEqual(slugs(fitting(shop, read({made: 'shea-butter'}))), ['shea-balm', 'shea-soap'])
  assert.deepEqual(slugs(fitting(shop, read({made: 'coconut-oil'}))), [
    'coconut-stick',
    'shea-soap',
  ])
})

test('each option counts what choosing it would leave, with the other blanks as they are', () => {
  assert.equal(count({}, 'help', 'dry-skin'), 2)
  assert.equal(count({}, 'help', 'skin-concerns'), 4)
  assert.equal(count({step: 'cleanse'}, 'help', 'dry-skin'), 1)
  assert.equal(count({step: 'deodorize'}, 'help', 'dry-skin'), 0)
  // The blank's own choice doesn't count against its other options.
  assert.equal(count({help: 'dry-skin'}, 'help', 'body-odor'), 2)
  assert.equal(count({scent: 'none'}, 'help', 'body-odor'), 1)
})

test('every count is the number of products that choosing it shows', () => {
  for (const start of [{}, {help: 'dry-skin'}, {step: 'cleanse', scent: 'none'}] as Record<
    string,
    string
  >[])
    for (const question of QUESTIONS)
      for (const {top, options} of optionsFor(shop, read(start), question))
        for (const option of top ? [top, ...options] : options)
          assert.equal(
            option.count,
            fitting(shop, read({...start, [question]: option.concept.slug})).length,
          )
})

test('options are grouped under their top concept, and a flat vocabulary has one group', () => {
  assert.deepEqual(
    optionsFor(shop, read({}), 'help').map(({top, options}) => [
      top?.concept.slug,
      options.map(({concept}) => concept.slug),
    ]),
    [
      ['skin-concerns', ['body-odor', 'dry-skin']],
      ['hair-concerns', ['oily-scalp']],
    ],
  )
  // In the scheme's own order, which for a routine is the order of use.
  assert.deepEqual(
    optionsFor(shop, read({}), 'step').map(({top, options}) => [top, options.length]),
    [[undefined, 4]],
  )
})

test('with nothing left, dropping any one choice is offered with what it would leave', () => {
  const sentence = read({help: 'dry-skin', made: 'coconut-oil', step: 'moisturize'})
  assert.deepEqual(fitting(shop, sentence), [])
  assert.deepEqual(
    drops(shop, sentence).map(({drop, count}) => [drop, count]),
    [
      [['made'], 1],
      [['step'], 1],
    ],
  )
})

test('where dropping one choice isn’t enough, it offers two', () => {
  const sentence = read({
    help: 'body-odor',
    made: 'shea-butter',
    stand: 'fragrance-free',
    step: 'deodorize',
  })
  const offered = drops(shop, sentence)
  assert.ok(offered.length > 0)
  assert.ok(offered.every(({drop, count}) => drop.length === 2 && count > 0))
})

test('the scent switch can be dropped like any other choice', () => {
  const sentence = read({made: 'coconut-oil', step: 'deodorize', scent: 'none'})
  assert.deepEqual(
    drops(shop, sentence).map(({drop, count}) => [drop, count]),
    [
      [['step'], 1],
      [['scent'], 1],
    ],
  )
})

test('a sentence that finds something offers only the choices whose loss would add to it', () => {
  const offered = drops(shop, read({help: 'dry-skin', step: 'cleanse'}))
  assert.deepEqual(
    offered.map(({drop, count}) => [drop, count]),
    [
      [['help'], 2],
      [['step'], 2],
    ],
  )
  assert.deepEqual(drops(shop, read({help: 'dry-skin'})), [])
})

test('guides fit by the blanks they have tags for, and a step alone finds none', () => {
  assert.deepEqual(slugs(fittingGuides(shop, read({help: 'dry-skin', step: 'cleanse'}))), [
    'winter-skin',
  ])
  assert.deepEqual(fittingGuides(shop, read({step: 'cleanse'})), [])
  assert.deepEqual(fittingGuides(shop, read({help: 'dry-skin', stand: 'refillable'})), [])
})

test('typing finds a term by its other names, and says which', () => {
  const [first] = findTerms(shop, 'greasy hair')
  assert.equal(first.concept.slug, 'oily-scalp')
  assert.deepEqual([first.by, first.names], ['other', ['Greasy Hair']])
  assert.equal(findTerms(shop, 'unsc')[0].concept.slug, 'fragrance-free')
  assert.equal(findTerms(shop, 'fragrance free')[0].by, 'name')
})

test('a hidden label finds its term, and is never given back', () => {
  for (const typed of ['bo', 'BO', 'smelly', 'smel']) {
    const [first] = findTerms(shop, typed)
    assert.equal(first.concept.slug, 'body-odor', typed)
    assert.equal(first.by, 'hidden')
    assert.equal(first.names, undefined)
  }
})

test('one or two letters match only a whole name', () => {
  assert.deepEqual(
    findTerms(shop, 'bo').map(({concept}) => concept.slug),
    ['body-odor'],
  )
  assert.deepEqual(findTerms(shop, 'sh'), [])
})

test('words found across a term’s names count when no one name has them all', () => {
  const found = findTerms(shop, 'greasy roots')
  assert.deepEqual(
    found.map(({concept}) => concept.slug),
    ['oily-scalp'],
  )
  assert.deepEqual(found[0].names, ['Greasy Hair', 'Oily Roots'])
})

test('with no match for all the words, terms that share one are offered as that', () => {
  const found = findTerms(shop, 'purple shampoo')
  assert.deepEqual(
    found.map(({concept, by}) => [concept.slug, by]),
    [['shampoo', 'part']],
  )
  assert.deepEqual(findTerms(shop, 'purple'), [])
  assert.deepEqual(findTerms(shop, '  '), [])
})

test('the next step is the next one in a routine with something for the same concern', () => {
  const next = nextStep(shop, shop.product('shea-soap')!)
  assert.equal(next?.direction, 'next')
  assert.equal(next?.step.slug, 'moisturize')
  assert.equal(next?.concern.slug, 'dry-skin')
  assert.deepEqual(slugs(next?.products ?? []), ['shea-balm'])
  // The same step leads elsewhere for another concern.
  assert.equal(nextStep(shop, shop.product('plain-bar')!)?.step.slug, 'deodorize')
})

test('the last step points to the one before, and no concern points nowhere', () => {
  const before = nextStep(shop, shop.product('shea-balm')!)
  assert.deepEqual([before?.direction, before?.step.slug], ['before', 'cleanse'])
  assert.equal(nextStep(shop, shop.product('steel-dish')!), undefined)
})

test('guides beside a product keep those linked by hand apart from those joined by tags', () => {
  const byHand = guidesBeside(shop, shop.product('shea-balm')!)
  assert.deepEqual(slugs(byHand.byHand), ['winter-skin'])
  assert.deepEqual(byHand.byTags, [])
  const {byTags} = guidesBeside(shop, shop.product('shea-soap')!)
  assert.deepEqual(
    byTags.map(({guide: one, shared}) => [one.slug, slugs(shared)]),
    [['winter-skin', ['dry-skin', 'shea-butter']]],
  )
  // One tag in common is too little to say.
  assert.deepEqual(guidesBeside(shop, shop.product('coconut-stick')!).byTags, [])
})

test('added scent is read from whole ingredients, and tools are neither', () => {
  const scent = (ingredientList: string, more = {}) =>
    scentOf({slug: 'x', kind: 'Bar Soap', ingredientList, ...more})
  assert.deepEqual(scent('Olive oil, Lemon peel oil'), {is: 'added', by: ['Lemon peel oil']})
  assert.deepEqual(scent('Olive oil, clove powder'), {is: 'added', by: ['clove powder']})
  assert.equal(scent('Coconut oil, rosemary leaf extract').is, 'none added')
  // Not in the written list, but its name says enough.
  assert.equal(scent('Water, vetiver essential oil').is, 'added')
  assert.equal(scent('Varies by bag; every soap in the range may be included').is, 'unknown')
  assert.equal(scent('').is, 'unknown')
  assert.equal(
    scent('Stainless steel', {slug: 'everyday-safety-razor', kind: 'Shaving'}).is,
    'a tool',
  )
  assert.equal(scent('Silk, beeswax', {kind: 'Tools and Accessories'}).is, 'a tool')
})

test('related concepts cross from one vocabulary to another', () => {
  const shea = shop.vocabulary.bySlug.get('shea-butter')!
  assert.deepEqual(slugs(shea.related), ['dry-skin'])
  assert.equal(shop.questionOf(shea.related[0]), 'help')
})

test('a tag counts for the concepts above it, and says which tag it was', () => {
  const broad = shop.vocabulary.bySlug.get('oils-butters')!
  assert.equal(tagFor(shop.product('shea-balm')!, 'made', broad)?.slug, 'shea-butter')
  assert.equal(tagFor(shop.product('plain-bar')!, 'made', broad), undefined)
})

test('Shopify’s HTML becomes plain text', () => {
  assert.equal(
    plainText('<p>Mild &amp; plain.</p><p>It&#39;s soap.</p>'),
    "Mild & plain. It's soap.",
  )
})

test('typing a kind of thing finds its collection', () => {
  assert.deepEqual(slugs(findCollections(shop, 'soap')), ['bar-soaps'])
  assert.deepEqual(findCollections(shop, 'bar razors'), [])
  assert.deepEqual(findCollections(shop, ''), [])
})

test('only a Fragrance-Free tag beside a scented ingredient is a contradiction', () => {
  const [scented] = shopOf([
    product('x', {stand: ['fragrance-free']}, {ingredientList: 'Water, clove powder'}),
  ]).products
  assert.deepEqual(contradictsItsList(scented), ['clove powder'])
  assert.equal(contradictsItsList(shop.product('shea-soap')!), undefined)
  assert.equal(contradictsItsList(shop.product('coconut-stick')!), undefined)
})

test('AutoTag’s tags and the reviewed ones are compared as the same concepts', () => {
  const raw = rawShop([product('x', {help: ['dry-skin'], made: ['shea-butter']})])
  const vocabularies = buildVocabularies(raw, sites.shop)
  const run = {
    documents: {'product/x': {given: {concerns: ['Dry Skin'], values: ['Fragrance-Free']}}},
  }
  const reviewed = buildShop(raw, vocabularies)
  const autotag = buildShop(raw, vocabularies, autoTagShopTags(run as never, raw, sites.shop))
  const {kept, added, removed} = compareShopTags(reviewed.product('x')!, autotag.product('x')!)
  assert.deepEqual([kept, added, removed].map(slugs), [
    ['dry-skin'],
    ['shea-butter'],
    ['fragrance-free'],
  ])
  assert.equal(reviewed.questionOf(removed[0]), 'stand')
  const chosen = {choices: {stand: removed[0]}, noScent: false}
  assert.equal(fitting(autotag, chosen).length, 1)
  assert.equal(fitting(reviewed, chosen).length, 0)
})

test('the scent switch counts what turning it on would leave', () => {
  assert.equal(countNoScent(shop, read({})), 3)
  assert.equal(countNoScent(shop, read({help: 'dry-skin'})), 2)
  assert.equal(countNoScent(shop, read({step: 'deodorize'})), 0)
})

test('a term’s own name explains it before another name does', () => {
  const found = findTerms(shop, 'wash')
  assert.deepEqual([found[0].concept.slug, found[0].by], ['cleanse', 'other'])
  // "Butter" is in the term's own name, later than where another name has it.
  assert.equal(findTerms(shop, 'butter')[0].by, 'name')
})

test('a term offered for one shared word says which other name has it', () => {
  const [first] = findTerms(shop, 'purple roots')
  assert.deepEqual(
    [first.concept.slug, first.by, first.names],
    ['oily-scalp', 'part', ['Oily Roots']],
  )
  assert.equal(findTerms(shop, 'purple smelly')[0].names, undefined)
})

test('others like a product keep as much of its sentence as finds any', () => {
  const like = othersLike(shop, shop.product('shea-soap')!)
  // Nothing else is all of it. The balm shares its concern and its shea, but not its first oil.
  assert.deepEqual(sentenceParams(like!.sentence), {help: 'dry-skin'})
  assert.equal(like!.count, 1)
  assert.equal(othersLike(shop, shop.product('steel-dish')!), undefined)
})

test('what follows a Fragrance-Free product isn’t scented', () => {
  const other = shopOf([
    product('plain', {help: ['dry-skin'], stand: ['fragrance-free'], step: ['cleanse']}),
    product('rose', {help: ['dry-skin'], step: ['moisturize']}, {ingredientList: 'Clove powder'}),
    product('soap', {help: ['dry-skin'], step: ['cleanse']}),
  ])
  assert.equal(nextStep(other, other.product('plain')!), undefined)
  assert.deepEqual(slugs(nextStep(other, other.product('soap')!)!.products), ['rose'])
})
