import assert from 'node:assert/strict'
import {readdirSync, readFileSync} from 'node:fs'
import {describe, it} from 'node:test'

import {
  checkPhotos,
  downloader,
  imageOf,
  planPhotos,
  sameSize,
  SOURCE,
  waitFor,
  withPhotos,
  type Photo,
  type Photos,
  type PhotoAsset,
} from './photos-plan.ts'
import {notLanded, planUndo, planUpdate, type StoredDocument} from './update-plan.ts'

const photo = (over: Partial<Photo> = {}): Photo => ({
  file: 'File:A.jpg',
  page: 'https://commons.wikimedia.org/wiki/File:A.jpg',
  large: {url: 'https://thumb.wikimedia.org/a/1920px-A.jpg', width: 1920, height: 1280},
  small: {url: 'https://thumb.wikimedia.org/a/960px-A.jpg', width: 960, height: 640},
  width: 6000,
  height: 4000,
  author: 'Ann',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
  alt: 'A tree.',
  ...over,
})
const guide = (slug: string, over: Record<string, unknown> = {}): StoredDocument => ({
  _id: `guide-${slug}`,
  _type: 'guide',
  _rev: `rev-${slug}`,
  slug: {current: slug},
  ...over,
})
const wanted = (...slugs: string[]) =>
  slugs.map((slug) => ({_id: `guide-${slug}`, _type: 'guide', slug: {current: slug}}))
const asset = (id: string, file = 'File:A.jpg'): PhotoAsset => ({
  _id: id,
  source: {name: SOURCE, id: file},
})

describe('checkPhotos', () => {
  it('passes a list with one photograph for each guide', () => {
    assert.deepEqual(
      checkPhotos({a: photo(), b: photo({file: 'File:B.jpg'})}, wanted('a', 'b')),
      [],
    )
  })
  const reports = (name: string, photos: Photos, pattern: RegExp) =>
    it(`reports ${name}`, () => {
      const problems = checkPhotos(photos, wanted('a'))
      assert.equal(problems.length, 1, problems.join('\n'))
      assert.match(problems[0], pattern)
    })
  reports('a guide with none', {}, /a has no photograph/)
  reports('one for no guide', {a: photo(), z: photo({file: 'File:Z.jpg'})}, /z isn't a document/)
  reports('no alternative text', {a: photo({alt: ' '})}, /a has no alt/)
  reports('no credit', {a: photo({author: ''})}, /a has no author/)
  for (const license of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'GFDL', 'All rights reserved', 'CC BY'])
    reports(`the license ${license}`, {a: photo({license})}, /license/)
  for (const license of ['Public domain', 'CC0 1.0', 'CC BY 2.0', 'CC BY-SA 2.5 CA'])
    it(`allows ${license}`, () =>
      assert.deepEqual(checkPhotos({a: photo({license})}, wanted('a')), []))
  reports(
    'an image from anywhere but Commons',
    {a: photo({large: {url: 'https://wikimedia.org.evil.test/a.jpg', width: 1, height: 1}})},
    /large isn't on Wikimedia/,
  )
  reports(
    'an address that isn’t https',
    {a: photo({page: 'http://commons.wikimedia.org/wiki/File:A.jpg'})},
    /page isn't on Wikimedia/,
  )
  reports('a focal point outside the picture', {a: photo({focalPoint: {x: 1.2, y: 0.5}})}, /focal/)
  it('reports one photograph used twice', () => {
    const problems = checkPhotos({a: photo(), b: photo()}, wanted('a', 'b'))
    assert.match(problems.join('\n'), /b has the same photograph as a/)
  })
})

describe('planPhotos', () => {
  it('uploads and sets a photograph where there’s none', () => {
    assert.deepEqual(planPhotos({a: photo()}, wanted('a'), [guide('a')], []), {
      steps: [{slug: 'a', id: 'guide-a', rev: 'rev-a', photo: photo(), asset: null}],
      left: [],
    })
  })
  it('uses an upload from an earlier run, by its Commons file', () => {
    const {steps} = planPhotos(
      {a: photo()},
      wanted('a'),
      [guide('a')],
      [asset('image-other', 'File:B.jpg'), {_id: 'image-mine', source: null}, asset('image-a')],
    )
    assert.equal(steps[0].asset, 'image-a')
  })
  it('doesn’t take another source’s asset with the same id for its own', () => {
    const other = {_id: 'image-x', source: {name: 'unsplash', id: 'File:A.jpg'}}
    assert.equal(planPhotos({a: photo()}, wanted('a'), [guide('a')], [other]).steps[0].asset, null)
  })
  const leaves = (name: string, stored: StoredDocument[], pattern: RegExp) =>
    it(`leaves alone ${name}`, () => {
      const {steps, left} = planPhotos({a: photo()}, wanted('a'), stored, [asset('image-a')])
      assert.deepEqual(steps, [])
      assert.equal(left[0].slug, 'a')
      assert.match(left[0].why, pattern)
    })
  const holding = (_ref: string) => ({image: {_type: 'image', asset: {_ref, _type: 'reference'}}})
  leaves('a guide with someone’s own image', [guide('a', holding('image-mine'))], /has an image/)
  leaves('one this tool did already', [guide('a', holding('image-a'))], /has this photograph/)
  leaves('one with only a caption', [guide('a', {image: {_type: 'image', alt: 'Mine'}})], /image/)
  leaves(
    'one with a draft, which would undo it when published',
    [guide('a'), {...guide('a'), _id: 'drafts.guide-a'}],
    /unpublished copy, drafts\.guide-a/,
  )
  leaves(
    'one in a release',
    [guide('a'), {...guide('a'), _id: 'versions.r1.guide-a'}],
    /versions\.r1/,
  )
  leaves('one that isn’t there', [], /isn't in the dataset/)
})

describe('imageOf', () => {
  it('holds the picture, its text, its credit, its license and where it came from', () => {
    assert.deepEqual(imageOf(photo(), 'image-a'), {
      _type: 'image',
      asset: {_type: 'reference', _ref: 'image-a'},
      alt: 'A tree.',
      credit: 'Ann',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg',
    })
  })
  it('turns a focal point into a hotspot that stays inside the picture', () => {
    const {hotspot, crop} = imageOf(photo({focalPoint: {x: 0.1, y: 0.5}}), 'image-a')
    assert.deepEqual(hotspot, {
      _type: 'sanity.imageHotspot',
      x: 0.1,
      y: 0.5,
      width: 0.2,
      height: 0.3,
    })
    assert.deepEqual(crop, {_type: 'sanity.imageCrop', top: 0, bottom: 0, left: 0, right: 0})
  })
  it('can be undone, and only while it’s as it was set', () => {
    const change = {
      id: 'guide-a',
      rev: 'rev-a',
      set: {image: imageOf(photo(), 'image-a')},
      before: {image: null},
    }
    const after = guide('a', {image: imageOf(photo(), 'image-a'), _rev: 'later'})
    assert.deepEqual(notLanded([change], [after]), [])
    assert.deepEqual(planUndo([change], [after]).changes, [
      {id: 'guide-a', rev: 'later', set: {image: null}, before: change.set},
    ])
    const edited = guide('a', {image: {...imageOf(photo(), 'image-a'), alt: 'Mine'}})
    assert.deepEqual(planUndo([change], [edited]).changes, [])
  })
})

describe('waitFor', () => {
  const now = Date.parse('2026-12-28T12:00:00Z')
  it('waits as long as Commons asks, in seconds or until a date', () => {
    assert.equal(waitFor('30', now), 30_000)
    assert.equal(waitFor('Mon, 28 Dec 2026 12:02:00 GMT', now), 120_000)
  })
  it('waits a minute when it doesn’t say, and never less than the usual gap', () => {
    assert.equal(waitFor(null, now), 60_000)
    assert.equal(waitFor('soon', now), 60_000)
    assert.equal(waitFor('0', now), 4_000)
    assert.equal(waitFor('Mon, 28 Dec 2026 11:00:00 GMT', now), 4_000)
  })
})

describe('downloader', () => {
  /** Commons and a clock, both pretend: answers in order, and what each request and wait was. */
  const commons = (...answers: Response[]) => {
    let time = 1_000_000
    const requests: {at: number; url: string; client: string | null}[] = []
    const download = downloader({
      fetch: async (url, init) => {
        requests.push({at: time, url, client: new Headers(init.headers).get('user-agent')})
        time += 500
        return answers.shift()!
      },
      pause: async (ms) => void (time += ms),
      now: () => time,
    })
    return {download, requests}
  }
  const picture = (bytes = 'jpeg') => new Response(bytes, {headers: {'content-type': 'image/jpeg'}})
  const busy = (after?: string, status = 429) =>
    new Response('busy', {status, headers: after ? {'retry-after': after} : {}})

  it('asks for the large size, by a plain name, four seconds after the last answer', async () => {
    const {download, requests} = commons(picture('one'), picture('two'))
    assert.equal((await download(photo())).toString(), 'one')
    assert.equal((await download(photo())).toString(), 'two')
    assert.deepEqual(requests[0], {
      at: 1_000_000,
      url: 'https://thumb.wikimedia.org/a/1920px-A.jpg',
      client: 'demo-site/1.0',
    })
    assert.equal(requests[1].at - requests[0].at, 4_500)
  })
  it('waits as long as it’s asked to, then tries again', async () => {
    const {download, requests} = commons(busy('30'), busy(undefined, 503), picture())
    await download(photo())
    assert.equal(requests[1].at - requests[0].at, 30_500)
    assert.equal(requests[2].at - requests[1].at, 60_500)
  })
  it('gives up when Commons stays busy, or has no such picture', async () => {
    const always = commons(...Array.from({length: 9}, () => busy('1')))
    await assert.rejects(always.download(photo()), /still busy/)
    assert.equal(always.requests.length, 5)
    const gone = commons(new Response('', {status: 404}))
    await assert.rejects(gone.download(photo()), /File:A\.jpg: Commons answered 404/)
  })
  it('refuses a page sent in place of a picture', async () => {
    const page = new Response('<html>', {headers: {'content-type': 'text/html'}})
    await assert.rejects(commons(page).download(photo()), /text\/html/)
  })
})

describe('sameSize', () => {
  it('allows for rounding, and nothing more', () => {
    assert.ok(sameSize(photo().large, {width: 1920, height: 1281}))
    assert.ok(!sameSize(photo().large, {width: 1920, height: 1283}))
    assert.ok(!sameSize(photo().large, {width: 960, height: 640}))
  })
})

describe('travel’s own list', () => {
  const from = new URL('../packages/travel/', import.meta.url)
  const photos = JSON.parse(readFileSync(new URL('photos.json', from), 'utf8')) as Photos
  const slugs = readdirSync(new URL('content/guides/', from)).map((file) => file.slice(0, -3))
  it('has an allowed, credited, described photograph for every guide', () => {
    assert.equal(slugs.length, 45)
    assert.deepEqual(checkPhotos(photos, wanted(...slugs)), [])
  })
})

describe('withPhotos', () => {
  const photos = {a: photo({focalPoint: {x: 0.37, y: 0.53}}), b: photo({file: 'File:B.jpg'})}
  const assets = [asset('image-a'), asset('image-b', 'File:B.jpg')]
  const published = imageOf(photos.a, 'image-a')

  it('expects the photograph on a document that holds exactly it', () => {
    const [a, b] = withPhotos(
      photos,
      wanted('a', 'b'),
      [guide('a', {image: published}), guide('b')],
      assets,
    )
    assert.deepEqual(a.image, published)
    assert.ok(!('image' in b), 'one without its photograph isn’t expected to have it')
  })
  const update = (image: unknown, list: readonly PhotoAsset[] = assets) => {
    const stored = [guide('a', {image})]
    return planUpdate(withPhotos(photos, wanted('a'), stored, list), stored, {guide: ['topics']})
  }
  it('lets an update past it', () => {
    assert.deepEqual(update(published).problems, [])
  })
  for (const [name, image] of [
    ['another picture', {...published, asset: {_type: 'reference', _ref: 'image-z'}}],
    ['a crop someone changed', {...published, crop: {...published.crop, top: 0.2}}],
    ['a credit someone changed', {...published, credit: 'Bob'}],
    ['anything added to it', {...published, caption: 'Mine'}],
  ] as const)
    it(`stops an update on ${name}`, () =>
      assert.deepEqual(update(image).problems, ["guide-a: image isn't as it was imported"]))
  it('stops on an upload that isn’t the listed file', () => {
    assert.equal(update(published, [asset('image-a', 'File:Other.jpg')]).problems.length, 1)
  })
})
