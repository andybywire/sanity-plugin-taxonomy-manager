import assert from 'node:assert/strict'
import {test} from 'node:test'

import {byLine, creatorsOf, makerLines, namesToFind, type Maker} from './makers.ts'

const by = (...makers: (string | [name: string, role?: string, qualifier?: string])[]): Maker[] =>
  makers.map((one) => {
    const [name, role = 'artist', qualifier = ''] = typeof one === 'string' ? [one] : one
    return {name, details: '', role, qualifier}
  })
const line = (...makers: Parameters<typeof by>) => byLine(by(...makers))

test('a work with one artist has their name, and one with none has nothing', () => {
  assert.equal(line('Claude Monet'), 'Claude Monet')
  assert.equal(line(['Frederic Remington', 'sculptor']), 'Frederic Remington')
  assert.equal(line(['Walter Crane', '']), 'Walter Crane')
  assert.equal(line(), '')
})

test('a qualifier is never dropped', () => {
  assert.equal(line(['Suzanne Valadon', 'artist', 'attributed to']), 'Attributed to Suzanne Valadon')
  assert.equal(line(['Bihzad', 'artist', 'style of']), 'In the style of Bihzad')
  assert.equal(line(['Antimenes Painter', 'artist', 'manner of']), 'In the manner of Antimenes Painter')
  assert.equal(line(['Le Nain', 'artist', 'circle of']), 'Circle of Le Nain')
  assert.equal(line(['Hans Memling', 'artist', 'workshop of']), 'Workshop of Hans Memling')
  assert.equal(line(['Augustin Pajou', 'artist', 'copy after']), 'Copy after Augustin Pajou')
})

test('several are joined as the museum joins them', () => {
  assert.equal(line('Peter Bateman', 'Anne Bateman'), 'Peter Bateman and Anne Bateman')
  assert.equal(line('Wang Hui', 'Tu Luo', 'Yang Jin'), 'Wang Hui, Tu Luo and Yang Jin')
  assert.equal(line('A', 'B', 'C', 'D', ['E', 'designer']), 'A and others')
  assert.equal(line('Ugo da Carpi', ['Raphael', 'artist', 'after']), 'Ugo da Carpi, after Raphael')
  assert.equal(line('Paolo Veronese', ['Workshop', 'artist', 'and']), 'Paolo Veronese and workshop')
  assert.equal(
    line(['Praxiteles', 'artist', 'possibly by'], ['Follower', 'artist', 'or']),
    'Possibly by Praxiteles or follower',
  )
  assert.equal(
    line('Kōshun', ['Koshin', 'artist', 'assisted by'], ['Joshun', 'artist', 'assisted by']),
    'Kōshun, assisted by Koshin and Joshun',
  )
  assert.equal(
    line(['Su Hanchen', 'artist', 'tradition of'], ['Wang Juzhen', 'artist', 'tradition of']),
    'In the tradition of Su Hanchen and Wang Juzhen',
  )
  assert.equal(
    line(['Muhammad Rizavi Hindi', 'artist', 'attributed to'], 'Ahmad al-Husaini'),
    'Attributed to Muhammad Rizavi Hindi; Ahmad al-Husaini',
    'who’s sure and who isn’t stay apart',
  )
})

test('a maker, a manufacturer or a publisher is never passed off as an artist', () => {
  assert.equal(line(['Tiffany Studios', 'maker']), 'Made by Tiffany Studios')
  assert.equal(line(['Chelsea Porcelain Factory', 'manufacturer']), 'Made by Chelsea Porcelain Factory')
  assert.equal(line(['Hu Zhengyan', 'printed by']), 'Printed by Hu Zhengyan')
  assert.equal(
    line('Odilon Redon', ['Auguste Clot', 'printer'], ['Ambroise Vollard', 'publisher']),
    'Odilon Redon',
  )
  assert.equal(
    line(['Clara Wolcott Driscoll', 'designer'], ['Tiffany Studios', 'maker']),
    'Designed by Clara Wolcott Driscoll',
  )
  assert.equal(
    line(['Cosimo Tura', 'designed by', 'attributed to'], ['Rubinetto', 'woven in the workshop of']),
    'Design attributed to Cosimo Tura',
  )
  assert.equal(
    line(['Feodor Rückert', 'workmaster', 'attributed to'], ['House of Fabergé', 'maker']),
    'Made by House of Fabergé',
    'the workmaster is on its own page',
  )
  assert.equal(line(['Fontana Family', 'maker', 'circle of']), 'Circle of Fontana Family')
})

test('a work’s own page has everyone, with what each did', () => {
  const raw: Maker[] = [
    {name: 'Raphael', details: 'Italian, 1483–1520', role: 'artist', qualifier: 'after'},
    {name: 'Ambroise Vollard', details: 'French, 1867–1939', role: 'publisher', qualifier: ''},
    {name: 'Printed by Verneau', details: '', role: 'published by', qualifier: ''},
    {name: 'Feodor Rückert', details: '', role: 'workmaster', qualifier: 'attributed to'},
    {name: 'Workshop', details: '', role: 'artist', qualifier: 'and'},
    {name: 'Cosimo Tura', details: '', role: 'designed by', qualifier: 'attributed to'},
  ]
  assert.deepEqual(makerLines(raw), [
    'After Raphael (Italian, 1483–1520)',
    'Ambroise Vollard (French, 1867–1939), publisher',
    'Printed by Verneau',
    'Attributed to Feodor Rückert, workmaster',
    'And workshop',
    'Design attributed to Cosimo Tura',
  ])
})

test('the page’s data claims only the ones the museum is sure of', () => {
  const names = (list: Maker[]) => creatorsOf(list).map(({name}) => name)
  assert.deepEqual(names(by('Ugo da Carpi', ['Raphael', 'artist', 'after'])), ['Ugo da Carpi'])
  assert.deepEqual(names(by(['Bellotto', 'artist', 'attributed to'])), [])
  assert.deepEqual(names(by('Workshop or Circle of Wäldä Maryam')), [])
  assert.deepEqual(names(by('Redon', ['Vollard', 'publisher'])), ['Redon'])
  assert.deepEqual(names(by(['Praxiteles', 'artist', ''], ['Follower', 'artist', 'or'])), [], 'or')
  assert.deepEqual(creatorsOf(by(['Tiffany Studios', 'maker'])), [
    {name: 'Tiffany Studios', isGroup: true},
  ])
})

test('typing finds the names a listing shows, and not a printer’s or a bare “workshop”', () => {
  assert.deepEqual(
    namesToFind(
      by('Veronese', ['Workshop', 'artist', 'and'], ['Vollard', 'publisher'], ['Raphael', 'artist', 'after']),
    ),
    ['Veronese', 'Raphael'],
  )
})
