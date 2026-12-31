import assert from 'node:assert/strict'
import {test} from 'node:test'

import {readYears} from './when.ts'

test('reads a date as the museum writes it', () => {
  const cases: [string, number, number][] = [
    ['1872', 1872, 1872],
    ['c. 1391–1353 BCE', -1391, -1353],
    ['57 BCE–668 CE', -57, 668],
    ['1–100 CE', 1, 100],
    ['1303–4', 1303, 1304],
    ['c. 1788–89', 1788, 1789],
    ['1800s', 1800, 1899],
    ['1860s', 1860, 1869],
    ['1800s–1900s', 1800, 1999],
    ['late 1800s', 1866, 1899],
    ['early 1200s', 1200, 1233],
    ['mid-1700s–1802', 1734, 1802],
    ['400s BCE', -499, -400],
    ['late 400s–300s BCE', -433, -300],
    ['19th century', 1800, 1899],
    ['possibly 1800s', 1800, 1899],
    ['May 24, 1917', 1917, 1917],
    ['1185–1275 (radiocarbon date, 95.4% probability)', 1185, 1275],
  ]
  for (const [text, from, to] of cases) assert.deepEqual(readYears(text), {from, to}, text)
})

test('says nothing of a date with no year in it', () => {
  assert.equal(readYears('Date unknown'), undefined)
  assert.equal(readYears(''), undefined)
})
