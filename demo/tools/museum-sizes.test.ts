import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {test} from 'node:test'

import {
  pictureFieldsOf,
  realSize,
  type ByHand,
  type Extents,
  type Picture,
} from '../packages/museum/real-size.ts'

const solid = (extents: Extents, shape: number) => {
  const size = realSize(extents, {shape, flat: false})
  return size && {height: size.height, from: size.from}
}
const flat = (extents: Extents, shape: number) => {
  const size = realSize(extents, {shape, flat: true})
  return size && {height: size.height, from: size.from}
}

test('a painting is pictured without its frame, though the frame fits as well', () => {
  const extents = {framed: {height: 1.17, width: 1.67}, unframed: {height: 1.013, width: 1.514}}
  assert.deepEqual(flat(extents, 1.513), {height: 1.013, from: 'unframed height'})
})

test('a scroll is pictured without its mount, and its shape says so', () => {
  const extents = {
    image: {height: 1.22, width: 0.536},
    overall: {height: 2.597, width: 0.801},
    'overall with knobs': {height: 2.597, width: 0.893},
  }
  assert.deepEqual(flat(extents, 0.44), {height: 1.22, from: 'image height'})
  assert.deepEqual(flat(extents, 0.31), {height: 2.597, from: 'overall height'})
})

test('a sheet is pictured whole, with its margins, where the image fits as well', () => {
  const extents = {image: {height: 0.468, width: 0.34}, sheet: {height: 0.574, width: 0.418}}
  assert.deepEqual(flat(extents, 0.73), {height: 0.574, from: 'sheet height'})
})

test('a mat and a block of text are never the work, unless nothing else is recorded', () => {
  const extents = {matted: {height: 0.61, width: 0.508}, image: {height: 0.338, width: 0.301}}
  assert.equal(flat(extents, 0.83)?.from, 'image height')
  assert.equal(solid({lid: {height: 0.05, width: 0.06}}, 1.2)?.from, 'lid height')
})

test('two sides of a sheet side by side keep its height', () => {
  const extents = {sheet: {height: 0.259, width: 0.368}}
  assert.deepEqual(flat(extents, 2.87), {height: 0.259, from: 'sheet height'})
})

test('two screens one above the other are twice as high', () => {
  const extents = {image: {height: 1.537, width: 3.292}}
  assert.deepEqual(flat(extents, 1.03), {height: 3.074, from: 'image height, twice'})
})

test('a cloth hung the other way is as high as it is wide', () => {
  const extents = {overall: {height: 2.515, width: 3.302}}
  assert.deepEqual(flat(extents, 0.76), {height: 3.302, from: 'overall width'})
})

test('a book measured open and pictured closed keeps its height', () => {
  const extents = {'album, opened': {height: 0.281, width: 0.42}}
  assert.deepEqual(flat(extents, 0.75), {height: 0.281, from: 'album, opened height'})
})

test('a plate face on is as high as it is wide, and a bowl from the side is not', () => {
  const plate = {overall: {height: 0.083, width: 0.4}}
  assert.deepEqual(solid(plate, 1.02), {height: 0.4, from: 'overall width'})
  assert.deepEqual(solid(plate, 4.2), {height: 0.083, from: 'overall height'})
  const parted = {diameter: {width: 0.235}, overall: {height: 0.031}}
  assert.deepEqual(solid(parted, 1), {height: 0.235, from: 'diameter'})
})

test('both sides of a coin are as high as it is wide', () => {
  assert.deepEqual(solid({diameter: {width: 0.029}}, 2.03), {height: 0.029, from: 'diameter'})
})

test('a statue seen from its side, or with its pair, keeps its height', () => {
  const statue = {overall: {height: 0.45, width: 0.166, depth: 0.283}}
  assert.deepEqual(solid(statue, 0.6), {height: 0.45, from: 'overall height'})
  const pair = {overall: {height: 0.237, width: 0.102}}
  assert.deepEqual(solid(pair, 0.95), {height: 0.237, from: 'overall height'})
})

test('a mirror too thin to stand is seen from above', () => {
  const extents = {overall: {height: 0.007, width: 0.165, length: 0.165}, rim: {height: 0.004}}
  assert.equal(solid(extents, 1)?.height, 0.165)
})

test('one length runs from corner to corner, and one width runs across', () => {
  const spoon = realSize({overall: {length: 0.25}}, {shape: 0.75, flat: false})
  assert.equal(spoon?.height.toFixed(3), '0.200')
  assert.deepEqual(solid({overall: {width: 0.2}}, 2), {height: 0.1, from: 'overall width'})
  assert.deepEqual(solid({overall: {height: 0.2}}, 2), {height: 0.2, from: 'overall height'})
})

test('nothing is made up where nothing fits', () => {
  assert.equal(flat({sheet: {height: 0.095, width: 0.358}}, 0.8), null)
  assert.equal(solid({}, 1), null)
})

const picture = (rest: Partial<Picture>): Picture => ({
  url: 'https://example.com/a.jpg',
  width: 600,
  height: 900,
  measured: {overall: {height: 0.3, width: 0.1}},
  ...rest,
})

test('a solid work is measured where it stands, and a flat one by its whole picture', () => {
  const found = [0.25, 0.1, 0.4, 0.8] as const
  assert.deepEqual(pictureFieldsOf(picture({found, backdrop: true}), 'Sculpture'), {
    imageUrl: 'https://example.com/a.jpg',
    imageWidth: 600,
    imageHeight: 900,
    imageOutline: {x: 0.25, y: 0.1, width: 0.4, height: 0.8},
    realHeight: 0.3,
    realHeightFrom: 'overall height',
  })
  const print = picture({found, backdrop: true, measured: {sheet: {height: 0.3, width: 0.2}}})
  assert.equal(pictureFieldsOf(print, 'Print').imageOutline, undefined)
})

test('a work with no size, or none that fits, says why', () => {
  const bare = pictureFieldsOf(picture({measured: {}}), 'Print')
  assert.equal(bare.realHeight, undefined)
  assert.equal(bare.realHeightNote, 'The museum records no size.')
  const odd = pictureFieldsOf(picture({measured: {sheet: {height: 0.1, width: 0.4}}}), 'Print')
  assert.equal(odd.realHeight, undefined)
  assert.match(odd.realHeightNote!, /None of the museum/)
})

test('a height set by hand still comes from a measurement in the record', () => {
  const work = picture({measured: {overall: {length: 0.4}}})
  const byHand: ByHand = {from: 'overall length', scale: 0.5, why: 'It lies across the picture.'}
  const {realHeight, realHeightFrom, realHeightNote} = pictureFieldsOf(work, 'Tools', byHand)
  assert.deepEqual(
    [realHeight, realHeightFrom, realHeightNote],
    [0.2, 'overall length', 'It lies across the picture.'],
  )
  assert.throws(() => pictureFieldsOf(work, 'Tools', {...byHand, from: 'overall height'}), /no "/)
})

test("the museum's data is as add-pictures.ts would write it", () => {
  const data = join(import.meta.dirname, '..', 'packages', 'museum', 'data')
  const read = (file: string) => readFileSync(join(data, file), 'utf8')
  const pictures = JSON.parse(read('pictures.json')) as Record<string, Picture>
  const byHand = JSON.parse(read('sizes-by-hand.json')) as Record<string, ByHand>
  const works = read('objects.jsonl')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  assert.equal(works.length, 1085)
  for (const {fields} of works) {
    const {accessionNumber, objectType, ...catalog} = fields.catalog
    const expected = pictureFieldsOf(pictures[accessionNumber], objectType, byHand[accessionNumber])
    const held = Object.entries(catalog).filter(([field]) => /^(image|realHeight)/.test(field))
    assert.deepEqual(Object.fromEntries(held), expected, accessionNumber)
    assert.ok(expected.realHeight || expected.realHeightNote, accessionNumber)
    if (expected.realHeight) assert.ok(expected.realHeight > 0.005 && expected.realHeight < 5)
  }
})
