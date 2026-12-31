import assert from 'node:assert/strict'
import {test} from 'node:test'

import {article, library} from './fixture.ts'
import {articleJsonLd, jsonLdScript, topicJsonLd} from './jsonld.ts'
import {PLAIN_VIEW, readView, viewHref} from './view.ts'

test('a link keeps the view, and leaves the defaults out', () => {
  assert.equal(viewHref('/topics/x', PLAIN_VIEW), '/topics/x')
  const why = readView({why: 'on'})
  assert.equal(viewHref('/search', why, {q: 'a b'}), '/search?q=a+b&why=on')
  const judging = readView({why: 'on', tags: 'autotag'})
  assert.equal(viewHref('/', judging), '/?why=on&judge=on&tags=autotag')
})

test("AutoTag's tags are only ever shown inside the why view", () => {
  assert.deepEqual(readView({tags: 'autotag', judge: 'on'}), PLAIN_VIEW)
  assert.deepEqual(readView({why: ['on', 'off'], tags: 'nonsense'}), {...PLAIN_VIEW, why: true})
})

test('a topic says what it is, with its links, and never its hidden labels', () => {
  const lib = library([article('x', ['heart-attack'])])
  const attack = lib.vocabulary.bySlug.get('heart-attack')!
  const data = topicJsonLd(attack, lib, {
    page: '/topics/x',
    article: ({slug}) => `/articles/${slug}`,
  })
  const about = data.about as Record<string, unknown>
  assert.equal(about['@id'], 'https://example.com/HEART-ATTACK')
  assert.equal(about.sameAs, 'http://id.nlm.nih.gov/mesh/D009203')
  assert.deepEqual(about.alternateName, ['Myocardial infarction', 'MI'])
  assert.doesNotMatch(JSON.stringify(data), /hart attack|hidden/i)
})

test('an article claims no medical review, and a topic without a MeSH link has none', () => {
  const lib = library([article('x', ['stroke'], {title: 'A </script> title'})])
  const data = articleJsonLd(lib.articles[0], lib, '/articles/x')
  assert.doesNotMatch(JSON.stringify(data), /review|Medical|sameAs/i)
  assert.doesNotMatch(jsonLdScript(data), /<\/script>/)
  assert.equal(JSON.parse(jsonLdScript(data)).headline, 'A </script> title')
})
