import assert from 'node:assert/strict'
import {test} from 'node:test'

import {bySeason, readSeason, strips} from './season.ts'

const months = (text: string) => readSeason(text).months.map((month) => month + 1).join(' ')

test('one month, and a run of them', () => {
  assert.equal(months('July'), '7')
  assert.equal(months('April to October'), '4 5 6 7 8 9 10')
  assert.equal(months('January to February'), '1 2')
})

test('a season over the new year', () => {
  assert.equal(months('November to February'), '1 2 11 12')
  assert.deepEqual(readSeason('October to April').stretches, [{from: 9, to: 3}])
})

test('two seasons, however they are joined', () => {
  assert.equal(months('March to May, September to November'), '3 4 5 9 10 11')
  assert.equal(months('March to May, October'), '3 4 5 10')
  assert.equal(months('March to May and October'), '3 4 5 10')
  assert.equal(months('May, and October to December'), '5 10 11 12')
})

test('part of a month counts as the month', () => {
  assert.equal(months('Late June to mid-September'), '6 7 8 9')
  assert.equal(months('First week of February'), '2')
  assert.equal(months('the last week of may to early july'), '5 6 7')
})

test('text it cannot read is given back, with no months', () => {
  for (const text of [
    'Summer',
    'April to',
    'Aprli to June',
    'April to June to August',
    'April to June, or whenever it is dry',
    'Any time except July',
    'March to May, Easter',
    'Not July',
    'May 5',
  ]) {
    assert.deepEqual(readSeason(text), {text, stretches: [], months: []}, text)
  }
  for (const nothing of ['', '  ', null, undefined]) assert.deepEqual(readSeason(nothing).months, [])
})

test('a season over the new year is drawn as two strips of one picture', () => {
  assert.deepEqual(strips(readSeason('November to February')), [
    {from: 0, to: 1, before: 2, whole: 4},
    {from: 10, to: 11, before: 0, whole: 4},
  ])
  assert.deepEqual(strips(readSeason('December to January')), [
    {from: 0, to: 0, before: 1, whole: 2},
    {from: 11, to: 11, before: 0, whole: 2},
  ])
})

test('two seasons are two strips, each with the whole picture', () => {
  assert.deepEqual(strips(readSeason('March to May, October')), [
    {from: 2, to: 4, before: 0, whole: 3},
    {from: 9, to: 9, before: 0, whole: 1},
  ])
})

test('rows run by when a season starts, the shorter first, and the unread last', () => {
  const row = (title: string, text: string) => ({title, season: readSeason(text)})
  const rows = [
    row('unread', 'Summer'),
    row('winter', 'November to February'),
    row('long', 'January to March'),
    row('b', 'January'),
    row('a', 'January'),
    row('spring', 'March to May, October'),
  ]
  assert.deepEqual(
    rows.sort(bySeason).map(({title}) => title),
    ['a', 'b', 'long', 'spring', 'winter', 'unread'],
  )
})
