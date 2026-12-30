import assert from 'node:assert/strict'
import {test} from 'node:test'

import {SHAPES} from './building.ts'
import {drawPlan, everyRoom, type Box, type Building, type PlanRoom} from './plan.ts'
import {linesIn, pieces, wide, widestPiece} from './serif.ts'

/** A room for so many works of its own, with others inside it. */
const room = (name: string, own: number, rooms: PlanRoom[] = [], note?: string): PlanRoom => ({
  id: name,
  name,
  own,
  count: own + rooms.reduce((sum, one) => sum + one.count, 0),
  rooms,
  ...(note ? {note} : {}),
})

const small = [
  room('People', 0, [
    room('Portraits', 12, [room('Ruler Portraits', 4), room('Self-Portraits', 1)]),
    room('Nudes', 1),
    room('Childhood', 3),
  ]),
  room('Power and Status', 0, [room('Commemoration', 3), room('War', 5, [room('Arms', 4)])]),
  room('Belief in Practice', 0, [
    room('Worship', 16, [room('Altar Furnishings', 0), room('Relics', 0)]),
    room('Rites of Passage', 2),
  ]),
  room('Objects in Use', 0, [room('Learning', 9, [room('Preparatory Studies', 6)])]),
]
/** The same building with far more in it, and most of that in a few rooms. */
const swollen = [
  room('People', 0, [
    room('Portraits', 234, [room('Ruler Portraits', 81), room('Self-Portraits', 87)], 'was 12'),
    room('Nudes', 224, [], 'was 1'),
    room('Childhood', 29, [], 'was 3'),
  ]),
  ...small.slice(1),
]

const plans: [string, readonly PlanRoom[]][] = [
  ['small', small],
  ['swollen', swollen],
  ['empty', [room('People', 0, [room('Portraits', 0), room('Nudes', 0)])]],
  ['one wing with nothing in it', [room('People', 3)]],
]
const buildings = plans.flatMap(([name, wings]) =>
  Object.entries(SHAPES).map(([width, shape]) => ({
    name: `${name}, ${width}`,
    wings,
    shape,
    building: drawPlan(wings, shape),
  })),
)

const right = ({x, w}: Box) => x + w
const bottom = ({y, h}: Box) => y + h
const overlap = (a: Box, b: Box) =>
  Math.min(right(a), right(b)) - Math.max(a.x, b.x) > 0.01 &&
  Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y) > 0.01
const area = ({w, h}: Box) => w * h

test('every theme has one room, inside the building, and no two overlap', () => {
  for (const {name, wings, building} of buildings) {
    const ids = wings.flatMap(everyRoom).map(({id}) => id)
    assert.deepEqual(building.rooms.map(({id}) => id).sort(), [...ids].sort(), name)
    building.rooms.forEach((one, at) => {
      assert.ok(one.x >= 0 && one.y >= 0, `${name}: ${one.id} starts outside`)
      assert.ok(right(one) <= building.width + 0.01, `${name}: ${one.id} is too far right`)
      assert.ok(bottom(one) <= building.height + 0.01, `${name}: ${one.id} is too far down`)
      for (const other of building.rooms.slice(at + 1))
        assert.ok(!overlap(one, other), `${name}: ${one.id} overlaps ${other.id}`)
    })
  }
})

test('every name fits its room, with its count beneath it', () => {
  for (const {name, wings, building} of buildings) {
    const known = new Map(wings.flatMap(everyRoom).map((one) => [one.id, one]))
    for (const {id, w, h, size} of building.rooms) {
      const {name: said, count, note} = known.get(id)!
      const inner = w - 14
      assert.ok(widestPiece(said) * size <= inner + 0.01, `${name}: ${said} is wider than its room`)
      const words = `${count}${note ? ` ${note}` : ''}`
      assert.ok(words.length * 7.2 <= inner + 0.5, `${name}: ${words} is wider than ${said}`)
      const tall = linesIn(said, size, inner) * size * 1.08 + 16 + 14
      assert.ok(tall <= h + 0.5, `${name}: ${said} is ${tall - h} taller than its room`)
    }
  }
})

test('a room is never smaller than its works, and a larger one holds more', () => {
  for (const {name, building} of buildings)
    for (const {id, floor, level} of building.rooms)
      if (level > 0) assert.ok(floor > 0.97, `${name}: ${id} has ${floor} of its floor`)
  const {building, wings} = buildings.find((one) => one.name === 'swollen, wide')!
  const works = new Map(wings.flatMap(everyRoom).map(({id, own}) => [id, own]))
  const exact = building.rooms.filter(
    ({id, level}) => level > 0 && works.get(id)! >= building.trueFrom,
  )
  assert.ok(exact.length >= 4, 'most of the large rooms are drawn as they should be')
  for (const one of exact) {
    const should = works.get(one.id)! * building.perWork
    // Its walls are part of its floor here, and drawn over the edge of it.
    assert.ok(area(one) / should < 1.21 && area(one) / should > 0.85, one.id)
  }
})

test('the same room swells when it holds more', () => {
  const at = (wings: readonly PlanRoom[], id: string) =>
    area(drawPlan(wings, SHAPES.wide).rooms.find((one) => one.id === id)!)
  assert.ok(at(swollen, 'Nudes') > 3 * at(small, 'Nudes'))
  assert.ok(at(swollen, 'Worship') < at(small, 'Worship'))
})

test('rooms inside a room are within its walls, and beside its own floor', () => {
  for (const {name, wings, building} of buildings) {
    const boxOf = new Map(building.rooms.map((one) => [one.id, one]))
    for (const wing of building.wings) {
      const within = wings.find(({id}) => id === wing.id)!
      for (const {id} of everyRoom(within)) {
        const box = boxOf.get(id)!
        assert.ok(
          box.x >= wing.x - 0.01 && right(box) <= right(wing) + 0.01,
          `${name}: ${id} leaves its wing`,
        )
      }
    }
  }
})

test('every room with a work in it has a door, and a closed one has none', () => {
  /** Whether the whole of a door is along one of a room's walls. A corner isn't enough. */
  const touches = (door: Box, one: Box) => {
    const across = Math.min(right(door), right(one)) - Math.max(door.x, one.x)
    const down = Math.min(bottom(door), bottom(one)) - Math.max(door.y, one.y)
    return (across >= door.w - 0.1 && down > -0.1) || (down >= door.h - 0.1 && across > -0.1)
  }
  const doorsOf = ({doors, rooms}: Building, id: string) =>
    doors.filter((door) =>
      touches(
        door,
        rooms.find((one) => one.id === id)!,
      ),
    )
  for (const {name, wings, building} of buildings)
    for (const {id, count} of wings.flatMap(({rooms}) => rooms.flatMap(everyRoom)))
      if (count > 0) assert.ok(doorsOf(building, id).length > 0, `${name}: no way into ${id}`)
      else assert.equal(doorsOf(building, id).length, 0, `${name}: ${id} is closed, with a door`)
})

test('a name breaks where a browser breaks it', () => {
  assert.deepEqual(pieces('Self-Portraits'), ['Self-', 'Portraits'])
  assert.equal(linesIn('Virgin and Child', 20, 1000), 1)
  assert.equal(linesIn('Virgin and Child', 20, wide('Virgin and') * 20 + 1), 2)
  assert.equal(linesIn('Virgin and Child', 20, wide('Virgin') * 20 + 1), 3)
  assert.equal(linesIn('Self-Portraits', 20, wide('Portraits') * 20 + 1), 2)
})
