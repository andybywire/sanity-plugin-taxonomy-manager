import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {test} from 'node:test'

import {withMakers, type Maker} from '../packages/museum/makers.ts'

test('a record gains its makers after its culture, and the rest stays as it was', () => {
  const catalog = {accessionNumber: '1', culture: 'Italy', technique: 'engraving'}
  const made = withMakers(catalog, [
    {name: 'Marcantonio Raimondi', role: 'artist'},
    {name: 'Raphael', details: 'Italian, 1483–1520', role: 'artist', qualifier: 'after'},
  ])
  assert.deepEqual(Object.keys(made), ['accessionNumber', 'culture', 'makers', 'technique'])
  assert.deepEqual(made.makers, [
    {_key: 'maker-1', _type: 'maker', name: 'Marcantonio Raimondi', role: 'artist'},
    {
      _key: 'maker-2',
      _type: 'maker',
      name: 'Raphael',
      details: 'Italian, 1483–1520',
      role: 'artist',
      qualifier: 'after',
    },
  ])
  assert.deepEqual(withMakers(made, []), catalog, 'and loses them, where there are none')
})

test("the museum's data is as add-makers.ts would write it, and leaves no qualifier out", () => {
  const data = join(import.meta.dirname, '..', 'packages', 'museum', 'data')
  const read = (file: string) => readFileSync(join(data, file), 'utf8')
  const makers = JSON.parse(read('makers.json')) as Record<string, Maker[]>
  const catalogs = read('objects.jsonl')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line).fields.catalog)
  for (const catalog of catalogs)
    assert.deepEqual(catalog, withMakers(catalog, makers[catalog.accessionNumber]))
  assert.equal(catalogs.filter((catalog) => catalog.makers).length, 527)
  const all = Object.values(makers).flat()
  assert.equal(all.filter(({qualifier}) => qualifier === 'attributed to').length, 30)
  assert.ok(all.every(({name}) => name && name === name.trim()))
})
