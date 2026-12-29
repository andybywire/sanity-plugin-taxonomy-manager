import {linesIn, widestPiece} from './serif.ts'

/**
 * #### Plan
 * The vocabulary as a building. A wing for each top concept, a room for each theme beneath it, and
 * a third-level theme is a room inside its room.
 *
 * **A room's floor is as large as the works in it:** so many square units for each, the same
 * across the building. One that would be too small for its name is as large as its name needs, and
 * `trueFrom` says how many works it takes to be drawn as it should be. A theme with rooms inside it is a hall with those rooms around it, and
 * the hall's floor is for the works with that theme itself.
 *
 * It's worked out for a few widths, and drawn in proportion between them. **No name is ever cut
 * off,** since each room is made to fit its own.
 */
export type PlanRoom = {
  /** One for each place in the building. A theme with two broader ones is in it twice. */
  id: string
  name: string
  /** The number it shows: every work in it, and in the rooms inside it. */
  count: number
  /** The works with the theme itself, which is what its own floor is for. */
  own: number
  /** More to say beside the count, which its room has to have space for. */
  note?: string
  rooms: PlanRoom[]
}

export type Box = {x: number; y: number; w: number; h: number}

export type DrawnRoom = Box & {
  id: string
  /** 0 for a wing's own name, 1 for a room, and 2 for a room inside a room. */
  level: 0 | 1 | 2
  /** The size its name is set in. */
  size: number
  /** Its floor, walls and all, for each unit its works should have. 1 is exact, and 2 twice. */
  floor: number
}

export type Door = Box & {id: string}

export type Building = {
  width: number
  height: number
  /** How much floor a work has. */
  perWork: number
  /** A room for this many works or more has the floor it should, within a fifth. */
  trueFrom: number
  rooms: DrawnRoom[]
  /** Each wing's whole place. */
  wings: (Box & {id: string})[]
  doors: Door[]
}

/** What every floor is laid out by. */
type Rule = {sizes: PlanShape['sizes']; perWork: number; isLoose: boolean}

export type PlanShape = {
  width: number
  /** As tall as it should be. It's taller if the names need it. */
  height: number
  /** How many wings are beside each other. */
  across: number
  /** The smallest a name is set in, and the largest. */
  sizes: {least: number; most: number; wing: number}
}

/** The gap between two boxes is a wall, and each leaves half of it. */
const WALL = {wing: 4, room: 2.5, inside: 0.5}
const PAD = 7
const LINE = 1.08
/** The count's line, its letters, which are all one width, and what's around a note. */
const COUNT = {height: 16, letter: 7.3, note: 7}
/** How many times as wide as it's tall a room can be. */
const LONGEST = 5
/** The steps that widths are tried in. */
const STEP = 10

/** One floor to lay out: a room, a hall, or a wing's name. */
type Leaf = {
  kind: 'leaf'
  id: string
  name: string
  level: 0 | 1 | 2
  area: number
  countWidth: number
  least: number
  most: number
  inset: number
  /** Whether it can be drawn larger than it should be, only to keep its shape. */
  isLoose: boolean
}
type Group = {
  kind: 'group'
  parts: Part[]
  inset: number
  /** The first part goes the whole way across, over the rest: a wing's name. */
  isOnTop?: boolean
}
type Part = Leaf | Group
/** How parts are put together: one over another, or side by side. */
type Cut = {kind: 'cut'; isSideBySide: boolean; first: Tree; second: Tree; share: number}
type Tree = Leaf | {kind: 'inset'; inset: number; inside: Tree} | Cut

const textHeight = (leaf: Leaf, size: number, width: number): number => {
  // A little less than there is, since a browser rounds letters to its own grid.
  const inner = width - 2 * (PAD + leaf.inset) - 1
  if (inner < widestPiece(leaf.name) * size || inner < leaf.countWidth) return Infinity
  const lines = linesIn(leaf.name, size, inner)
  return lines * size * LINE + COUNT.height + 2 * (PAD + leaf.inset)
}

/**
 * The least height a floor needs at a width: enough for its works, and for its name, and no more
 * than so many times as wide as it's tall. A wing's name goes the whole way across.
 */
const leafHeight = (
  leaf: Leaf,
  width: number,
  text = textHeight(leaf, leaf.least, width),
): number => {
  const height = Math.max(text, leaf.area / width)
  if (leaf.level === 0 || width <= height * LONGEST) return height
  // Another width is better. With too few rooms to fill a wing, there may be none.
  return leaf.isLoose ? width / LONGEST : Infinity
}

/** The narrowest and widest something can be drawn. */
type Span = readonly [number, number]
const possible = (heights: Float64Array): Span => [
  heights.findIndex(Number.isFinite),
  heights.findLastIndex(Number.isFinite),
]

/**
 * How wide the first of two parts side by side is, for the pair to be as short as it can: each is
 * shorter the wider it is, so that's where they're the same height. 0 if they can't be side by side.
 */
function evenly(a: Float64Array, b: Float64Array, width: number, spanA: Span, spanB: Span): number {
  if (spanA[0] < 0 || spanB[0] < 0) return 0
  let low = Math.max(spanA[0], width - spanB[1])
  let high = Math.min(spanA[1], width - spanB[0])
  if (low > high) return 0
  const first = low
  while (low < high) {
    const middle = (low + high) >> 1
    if (a[middle] > b[width - middle]) low = middle + 1
    else high = middle
  }
  const before = low - 1
  const taller = (left: number) => Math.max(a[left], b[width - left])
  return before >= first && taller(before) < taller(low) ? before : low
}

type Table = {height: Float64Array; tree: (at: number) => Tree}

/**
 * The least height for a group's parts, kept in order, at every width: each run of them is cut in
 * two, one over the other or side by side, wherever that comes out shortest.
 */
function tableOf(part: Part, columns: number): Table {
  if (part.kind === 'leaf')
    return {
      height: Float64Array.from({length: columns + 1}, (_, at) =>
        at === 0 ? Infinity : leafHeight(part, at * STEP),
      ),
      tree: () => part,
    }
  const tables = part.parts.map((one) => tableOf(one, columns))
  const n = tables.length
  const {isOnTop} = part
  const at = (from: number, to: number) => from * n + to
  const heights: Float64Array[] = []
  const cuts: Int32Array[] = []
  for (let from = 0; from < n; from++) heights[at(from, from)] = tables[from].height
  for (let length = 2; length <= n; length++)
    for (let from = 0; from + length <= n; from++) {
      const to = from + length - 1
      const best = new Float64Array(columns + 1).fill(Infinity)
      // Which part ends the first half, and how wide that is, or 0 where it's on top.
      const cut = new Int32Array(columns + 1)
      for (let end = from; end < to; end++) {
        const [a, b] = [heights[at(from, end)], heights[at(end + 1, to)]]
        const [spanA, spanB] = [possible(a), possible(b)]
        for (let width = 1; width <= columns; width++) {
          const over = a[width] + b[width]
          if (over < best[width]) {
            best[width] = over
            cut[width] = end * 1000
          }
          if (isOnTop && from === 0 && end === 0) continue
          const left = evenly(a, b, width, spanA, spanB)
          const beside = left > 0 ? Math.max(a[left], b[width - left]) : Infinity
          if (beside < best[width]) {
            best[width] = beside
            cut[width] = end * 1000 + left
          }
        }
      }
      heights[at(from, to)] = best
      cuts[at(from, to)] = cut
    }
  const treeOf = (from: number, to: number, width: number): Tree => {
    if (from === to) return tables[from].tree(width)
    const cut = cuts[at(from, to)][width]
    const [end, left] = [Math.floor(cut / 1000), cut % 1000]
    return {
      kind: 'cut',
      isSideBySide: left > 0,
      first: treeOf(from, end, left || width),
      second: treeOf(end + 1, to, left ? width - left : width),
      share: left ? left / width : 1,
    }
  }
  // The walls around it take from its width and add to its height.
  const less = Math.ceil((2 * part.inset) / STEP)
  const own = heights[at(0, n - 1)]
  return {
    height: Float64Array.from({length: columns + 1}, (_, width) =>
      width <= less ? Infinity : own[width - less] + 2 * part.inset,
    ),
    tree: (width) => ({
      kind: 'inset',
      inset: part.inset,
      inside: treeOf(0, n - 1, Math.max(1, width - less)),
    }),
  }
}

/**
 * A layout that's been chosen, with the least height of each part of it at every whole width, so
 * that the walls can go exactly where they should.
 */
type Fitted = {
  heights: Float64Array
  /** Whether it has a floor that's larger than its works already, and so can be larger still. */
  canGrow: (width: number) => boolean
} & (
  | {kind: 'leaf'; leaf: Leaf}
  | {kind: 'inset'; inset: number; inside: Fitted}
  | {kind: 'over'; first: Fitted; second: Fitted}
  | {kind: 'beside'; first: Fitted; second: Fitted; lefts: Int32Array}
)

function fit(tree: Tree, columns: number): Fitted {
  const table = (height: (width: number) => number) =>
    Float64Array.from({length: columns + 1}, (_, width) => (width === 0 ? Infinity : height(width)))
  if (tree.kind === 'leaf') {
    const needs = table((width) => textHeight(tree, tree.least, width))
    return {
      kind: 'leaf',
      leaf: tree,
      heights: table((width) => leafHeight(tree, width, needs[width])),
      canGrow: (width) => tree.level > 0 && needs[width] * width > tree.area * 1.001,
    }
  }
  if (tree.kind === 'inset') {
    const {inset} = tree
    const inside = fit(tree.inside, columns)
    return {
      kind: 'inset',
      inset,
      inside,
      heights: table((width) =>
        width > 2 * inset ? inside.heights[width - 2 * inset] + 2 * inset : Infinity,
      ),
      canGrow: (width) => inside.canGrow(width - 2 * inset),
    }
  }
  const [first, second] = [fit(tree.first, columns), fit(tree.second, columns)]
  if (!tree.isSideBySide)
    return {
      kind: 'over',
      first,
      second,
      heights: table((width) => first.heights[width] + second.heights[width]),
      canGrow: (width) => first.canGrow(width) || second.canGrow(width),
    }
  const [a, b] = [first.heights, second.heights]
  const [spanA, spanB] = [possible(a), possible(b)]
  const lefts = Int32Array.from({length: columns + 1}, (_, width) =>
    evenly(a, b, width, spanA, spanB),
  )
  return {
    kind: 'beside',
    first,
    second,
    lefts,
    heights: table((width) =>
      lefts[width] > 0 ? Math.max(a[lefts[width]], b[width - lefts[width]]) : Infinity,
    ),
    canGrow: (width) => first.canGrow(lefts[width]) || second.canGrow(width - lefts[width]),
  }
}

/** Puts each floor in its place. Widths are whole numbers all the way down, and heights needn't be. */
function place(fitted: Fitted, box: Box, put: (leaf: Leaf, box: Box) => void): void {
  const {x, y, w, h} = box
  switch (fitted.kind) {
    case 'leaf':
      return put(fitted.leaf, box)
    case 'inset': {
      const {inset} = fitted
      const within = {x: x + inset, y: y + inset, w: w - 2 * inset, h: h - 2 * inset}
      return place(fitted.inside, within, put)
    }
    case 'beside': {
      const left = fitted.lefts[w]
      place(fitted.first, {x, y, w: left, h}, put)
      return place(fitted.second, {x: x + left, y, w: w - left, h}, put)
    }
    case 'over': {
      const [top, bottom] = [fitted.first.heights[w], fitted.second.heights[w]]
      // Any height to spare goes to the rooms that are larger than their works already.
      const [upper, lower] = [fitted.first.canGrow(w), fitted.second.canGrow(w)]
      const isName = fitted.first.kind === 'leaf' && fitted.first.leaf.level === 0
      const share = isName ? 0 : upper === lower ? top / (top + bottom) : Number(upper)
      const first = top + (h - top - bottom) * share
      place(fitted.first, {x, y, w, h: first}, put)
      return place(fitted.second, {x, y: y + first, w, h: h - first}, put)
    }
  }
}

const leafOf = (
  {id, name, own, count, note}: PlanRoom,
  level: 0 | 1 | 2,
  {sizes: {least, most, wing}, perWork, isLoose}: Rule,
): Leaf => ({
  isLoose,
  kind: 'leaf',
  id,
  name,
  level,
  area: own * perWork,
  countWidth: `${count}${note ? ` ${note}` : ''}`.length * COUNT.letter + (note ? COUNT.note : 0),
  least: level === 0 ? wing : least,
  most: level === 0 ? wing : most,
  inset: level === 2 ? WALL.inside : WALL.room,
})

const partOf = (room: PlanRoom, rule: Rule): Part => {
  const hall = leafOf(room, 1, rule)
  if (room.rooms.length === 0) return hall
  // One thick wall goes around them all, with thin ones between. Any rooms deeper than this are
  // counted in the ones they're in.
  return {
    kind: 'group',
    parts: [{...hall, inset: WALL.inside}, ...room.rooms.map((one) => leafOf(one, 2, rule))],
    inset: WALL.room - WALL.inside,
  }
}

const wingOf = (wing: PlanRoom, rule: Rule): Group => ({
  kind: 'group',
  inset: WALL.wing,
  isOnTop: true,
  parts: [
    leafOf(wing, 0, rule),
    ...(wing.rooms.length > 0
      ? [
          {
            kind: 'group' as const,
            inset: 0,
            parts: wing.rooms.map((room) => partOf(room, rule)),
          },
        ]
      : []),
  ],
})

/** Every wing, in rows that never change, so that one plan can be compared with another. */
function lay(wings: readonly PlanRoom[], shape: PlanShape, perWork: number, isLoose = false) {
  const columns = Math.floor(shape.width / STEP)
  const rows: Tree[] = []
  let height = 0
  for (let at = 0; at < wings.length; at += shape.across) {
    const inRow = wings.slice(at, at + shape.across)
    const tables = inRow.map((wing) =>
      tableOf(wingOf(wing, {sizes: shape.sizes, perWork, isLoose}), columns),
    )
    // Side by side, each as wide as makes the row shortest.
    let best = tables[0].height
    const lefts: Int32Array[] = []
    for (const {height: beside} of tables.slice(1)) {
      const next = new Float64Array(columns + 1).fill(Infinity)
      const cut = new Int32Array(columns + 1)
      const [spanA, spanB] = [possible(best), possible(beside)]
      for (let width = 2; width <= columns; width++) {
        const left = evenly(best, beside, width, spanA, spanB)
        cut[width] = left
        if (left > 0) next[width] = Math.max(best[left], beside[width - left])
      }
      best = next
      lefts.push(cut)
    }
    const treeOf = (last: number, width: number): Tree => {
      if (last === 0) return tables[0].tree(width)
      const left = lefts[last - 1][width]
      return {
        kind: 'cut',
        isSideBySide: true,
        first: treeOf(last - 1, left),
        second: tables[last].tree(width - left),
        share: left / width,
      }
    }
    rows.push(treeOf(inRow.length - 1, columns))
    height += best[columns]
  }
  return {rows, height}
}

/**
 * #### Draw Plan
 * The building at one width: as much floor for each work as its height has room for.
 */
export function drawPlan(wings: readonly PlanRoom[], shape: PlanShape): Building {
  let least = 0
  let most = (shape.width * shape.height) / Math.max(1, totalOf(wings))
  let laid = lay(wings, shape, 0)
  const isLoose = !Number.isFinite(laid.height)
  if (isLoose) laid = lay(wings, shape, 0, isLoose)
  // Where the names alone need more height than it should have, it's as tall as they need, and
  // a little more, or no room could be larger than another.
  const height = Math.max(shape.height, laid.height * 1.15)
  let perWork = 0
  for (let turn = 0; turn < 9; turn++) {
    const middle = (least + most) / 2
    const next = lay(wings, shape, middle, isLoose)
    if (next.height <= height) {
      laid = next
      perWork = middle
      least = middle
    } else most = middle
  }

  const rooms: DrawnRoom[] = []
  const wingBoxes: Building['wings'] = []
  let y = 0
  const fitted = laid.rows.map((row) => fit(row, shape.width))
  const needs = fitted.map(({heights}) => heights[shape.width])
  const needed = needs.reduce((sum, one) => sum + one, 0)
  fitted.forEach((row, at) => {
    const h = (needs[at] / needed) * height
    place(row, {x: 0, y, w: shape.width, h}, (leaf, box) => rooms.push(drawnOf(leaf, box)))
    y += h
  })
  for (const wing of wings) {
    const ids = new Set(everyRoom(wing).map(({id}) => id))
    wingBoxes.push({id: wing.id, ...around(rooms.filter(({id}) => ids.has(id)))})
  }
  return {
    width: shape.width,
    height,
    perWork,
    trueFrom: trueFrom(wings, rooms),
    rooms,
    wings: wingBoxes,
    doors: doorsIn(wings, rooms),
  }
}

function trueFrom(wings: readonly PlanRoom[], rooms: readonly DrawnRoom[]): number {
  const works = new Map(wings.flatMap(everyRoom).map(({id, own}) => [id, own]))
  const loose = rooms.filter(({level, floor}) => level > 0 && floor > 1.2)
  return Math.max(0, ...loose.map(({id}) => works.get(id)!)) + 1
}

/** A wing or a room, and every room inside it. */
export const everyRoom = (room: PlanRoom): PlanRoom[] => [room, ...room.rooms.flatMap(everyRoom)]

const totalOf = (wings: readonly PlanRoom[]): number =>
  wings.reduce((sum, {own, rooms}) => sum + own + totalOf(rooms), 0)

const around = (boxes: readonly Box[]): Box => {
  const x = Math.min(...boxes.map((one) => one.x))
  const y = Math.min(...boxes.map((one) => one.y))
  return {
    x,
    y,
    w: Math.max(...boxes.map((one) => one.x + one.w)) - x,
    h: Math.max(...boxes.map((one) => one.y + one.h)) - y,
  }
}

/** A floor without its walls, and its name as large as it can be there. */
function drawnOf(leaf: Leaf, box: Box): DrawnRoom {
  const {inset, id, level, area} = leaf
  // As large as its floor, so that two rooms of a size have names of a size, wherever they fit.
  const most = Math.min(leaf.most, Math.sqrt(box.w * box.h) * 0.2)
  let size = leaf.least
  while (size + 1 <= most && textHeight(leaf, size + 1, box.w) <= box.h) size += 1
  return {
    id,
    level,
    x: box.x + inset,
    y: box.y + inset,
    w: box.w - 2 * inset,
    h: box.h - 2 * inset,
    size,
    floor: area > 0 ? (box.w * box.h) / area : Infinity,
  }
}

const DOOR = 16

/** Where two boxes share a wall that's long enough for a door, the gap in it. */
function between(a: Box, b: Box): Box | undefined {
  const near = 2 * (WALL.wing + WALL.room) + 1
  const overlap = (from: number, length: number, other: number, otherLength: number) =>
    [Math.max(from, other), Math.min(from + length, other + otherLength)] as const
  const [left, right] = overlap(a.x, a.w, b.x, b.w)
  const [top, bottom] = overlap(a.y, a.h, b.y, b.h)
  const middle = (from: number, to: number) => (from + to - DOOR) / 2
  if (right - left >= DOOR + 6) {
    const [upper, lower] = a.y < b.y ? [a, b] : [b, a]
    const gap = lower.y - (upper.y + upper.h)
    if (gap >= 0 && gap <= near)
      return {x: middle(left, right), y: upper.y + upper.h, w: DOOR, h: gap}
  }
  if (bottom - top >= DOOR + 6) {
    const [first, second] = a.x < b.x ? [a, b] : [b, a]
    const gap = second.x - (first.x + first.w)
    if (gap >= 0 && gap <= near)
      return {x: first.x + first.w, y: middle(top, bottom), w: gap, h: DOOR}
  }
  return undefined
}

/**
 * #### Doors
 * One for each room with a work in it, so that every open room can be walked to from its wing's
 * name: into its own hall, or through a room that has a way there. **A closed room has none.**
 */
function doorsIn(wings: readonly PlanRoom[], rooms: readonly DrawnRoom[]): Door[] {
  const boxOf = new Map(rooms.map((room) => [room.id, room]))
  const doors: Door[] = []
  const connect = (from: string, ids: string[]) => {
    const reached = [from]
    const waiting = new Set(ids)
    for (const at of reached)
      for (const id of waiting) {
        const gap = between(boxOf.get(at)!, boxOf.get(id)!)
        if (!gap) continue
        waiting.delete(id)
        reached.push(id)
        doors.push({id, ...gap})
      }
    return [...waiting]
  }
  const isOpen = ({count}: PlanRoom) => count > 0
  for (const wing of wings) {
    const halls = wing.rooms.filter(isOpen)
    const inside = halls.flatMap(({rooms: within}) => within.filter(isOpen))
    // The hall first, and then through whichever rooms it takes.
    const left = connect(
      wing.id,
      [...halls, ...inside].map(({id}) => id),
    )
    for (const id of left) {
      const gap = rooms
        .map((other) => other.id !== id && between(other, boxOf.get(id)!))
        .find(Boolean)
      if (gap) doors.push({id, ...gap})
    }
  }
  return doors
}
