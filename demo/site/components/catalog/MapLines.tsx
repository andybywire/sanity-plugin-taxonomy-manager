'use client'

import {useEffect, useLayoutEffect, useRef, useState} from 'react'

import type {ConnectionsMap, MapLink} from '../../lib/connections.ts'

type Box = {left: number; right: number; top: number; bottom: number}
type Line = Pick<MapLink, 'from' | 'to' | 'kind'>
type Path = {key: string; kind: MapLink['kind']; d: string}

const middle = ({top, bottom}: Box) => (top + bottom) / 2
/** Room for a rail beside a column of items. */
const RAIL = 18

/**
 * One bracket from a place to several: a stem, one spine, and a tick to each. It's a single path,
 * because dashes drawn over one another would fill each other's gaps.
 */
function bracket(from: Box, to: Box[], at: number): string {
  const right = to[0].left >= from.right
  const start = right ? from.right : from.left
  const ends = to.map((box) => ({x: right ? box.left : box.right, y: middle(box)}))
  const nearest = right ? Math.min(...ends.map(({x}) => x)) : Math.max(...ends.map(({x}) => x))
  const y = middle(from)
  const turn = start + (nearest - start) * at
  // Too small a step to draw as one.
  for (const end of ends) if (Math.abs(end.y - y) < 5) end.y = y
  const ys = [y, ...ends.map((end) => end.y)]
  return [
    `M${start} ${y}H${turn}`,
    `M${turn} ${Math.min(...ys)}V${Math.max(...ys)}`,
    ...ends.map((end) => `M${turn} ${end.y}H${end.x}`),
  ].join('')
}

/** From a subject at the top: along above the columns, down beside each, and in to each item. */
function rails(from: Box, to: Box[], along: number): string {
  const columns = Map.groupBy(to, ({left}) => Math.round(left))
  const xs = [...columns.keys()].map((left) => left - RAIL)
  const start = Math.min(Math.max(from.left + 2 * RAIL, ...xs.slice(0, 1)), from.right)
  return [
    `M${start} ${from.bottom}V${along}`,
    `M${Math.min(start, ...xs)} ${along}H${Math.max(start, ...xs)}`,
    ...[...columns].flatMap(([left, boxes]) => {
      const ys = boxes.map(({top, bottom}) => top + (bottom - top) * 0.3)
      return [
        `M${left - RAIL} ${along}V${Math.max(...ys)}`,
        ...ys.map((y) => `M${left - RAIL} ${y}H${left}`),
      ]
    }),
  ].join('')
}

function draw(
  {around, links}: {around: ConnectionsMap['around']; links: readonly Line[]},
  boxes: ReadonlyMap<string, Box>,
  /** Where the columns begin, under the subject and whatever is beside it. */
  columnsTop: number,
): Path[] {
  const paths: Path[] = []
  const across = around === 'subject' ? links.filter(({kind}) => kind === 'hand') : []
  for (const {from, to} of across) {
    const [a, b] = [boxes.get(from), boxes.get(to)].sort((x, y) => (x?.left ?? 0) - (y?.left ?? 0))
    if (!a || !b) continue
    const y = b.top + (b.bottom - b.top) * 0.7
    paths.push({
      key: `${from}>${to}`,
      kind: 'hand',
      d: `M${a.right} ${middle(a)}h6L${b.left - 6} ${y}h6`,
    })
  }
  const groups = Map.groupBy(
    links.filter((link) => !across.includes(link)),
    ({from, kind}) => `${kind} ${from}`,
  )
  const sources = new Set([...groups.values()].map(([{from}]) => from))
  let turn = 0
  for (const [key, group] of groups) {
    const from = boxes.get(group[0].from)
    const to = group.flatMap(({to: id}) => boxes.get(id) ?? [])
    if (!from || to.length === 0) continue
    const {kind} = group[0]
    if (around === 'subject' && kind === 'tag')
      paths.push({key, kind, d: rails(from, to, columnsTop - RAIL)})
    else {
      // Each subject's line turns at its own place, so that no two run together.
      const isFocus = to[0].right <= from.left || kind !== 'tag' || turn === 0
      const at = isFocus ? 0.5 : 0.2 + (0.6 * turn) / Math.max(1, sources.size)
      if (kind === 'tag') turn += 1
      paths.push({key, kind, d: bracket(from, to, at)})
    }
  }
  return paths
}

/** The map that was open before this one, if this one was reached from it. */
let last: string | undefined

/**
 * #### Map Lines
 * Draws the links between places already laid out on the page, by measuring where they are. So
 * the text can be any length or size. The list beside the map says the same in words.
 */
export function MapLines({
  around,
  links,
  focus,
}: {
  around: ConnectionsMap['around']
  links: readonly Line[]
  /** The place in the middle, by its id. */
  focus: string
}) {
  const svg = useRef<SVGSVGElement>(null)
  const [paths, setPaths] = useState<Path[]>([])

  useLayoutEffect(() => {
    const map = svg.current?.parentElement
    if (!map) return
    const nodes = [...map.querySelectorAll<HTMLElement>('[data-node]')]
    const measure = () => {
      const origin = map.getBoundingClientRect()
      const boxes = new Map(
        nodes.map((node) => {
          const {left, right, top, bottom} = node.getBoundingClientRect()
          return [
            node.dataset.node ?? '',
            {
              left: left - origin.left,
              right: right - origin.left,
              top: top - origin.top,
              bottom: bottom - origin.top,
            },
          ]
        }),
      )
      const column = map.querySelector('[data-column]')?.getBoundingClientRect()
      setPaths(draw({around, links}, boxes, column ? column.top - origin.top : 0))
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(map)
    for (const node of nodes) watcher.observe(node)
    return () => watcher.disconnect()
  }, [around, links])

  // Moving the map takes away the link that was pressed, so the keyboard goes to the new middle.
  useEffect(() => {
    const moved = last !== undefined && last !== focus
    last = focus
    if (moved && (!document.activeElement || document.activeElement === document.body))
      document.getElementById('map-focus')?.focus({preventScroll: true})
    return () => {
      // Leaving for a page without a map, not for another map: forget it once that's settled.
      setTimeout(() => {
        if (!document.getElementById('map-focus')) last = undefined
      }, 1000)
    }
  }, [focus])

  return (
    <svg ref={svg} className="map-lines" aria-hidden="true">
      {paths.map(({key, kind, d}) => (
        <path key={key} className={`is-${kind}`} d={d} />
      ))}
    </svg>
  )
}
