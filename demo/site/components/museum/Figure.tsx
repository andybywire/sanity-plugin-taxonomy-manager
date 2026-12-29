/**
 * #### Figure
 * A person or a hand to measure by, in outline, since it isn't a work. Each is drawn in
 * centimeters (a hand in millimeters), so its box is its size: 1.7 m tall, and 19 cm long.
 *
 * Every part is drawn twice, a little wider beneath, so that what's left showing is one outline.
 */
type Part = readonly [path: string, width: number]
const PERSON: readonly Part[] = [
  ['M18.6 34L14 61L13.4 85', 6],
  ['M41.4 34L46 61L46.6 85', 6],
  ['M25 86L24.6 126L24.4 164', 8.6],
  ['M35 86L35.4 126L35.6 164', 8.6],
  ['M24 166.6L19.4 167', 4.8],
  ['M36 166.6L40.6 167', 4.8],
  ['M30 18V30', 6.4],
]
const TORSO =
  'M30 27.5C25 28.6 19 29 17.2 33L20.6 60L20.7 86H39.3L39.4 60L42.8 33C41 29 35 28.6 30 27.5Z'
const HAND: readonly Part[] = [
  ['M43 112L36 42', 14.5],
  ['M57.5 110L56 17', 15],
  ['M72 112L77 27', 14.5],
  ['M86 118L96 57', 12.5],
  ['M46 156L27 126L12 98', 15.5],
]
const PALM =
  'M41 104L92.5 112C93 130 88 146 83 158C81 166 81 175 82 200H50C51 184 50 176 44 166C38 156 36 140 41 104Z'

/** A coin has no parts to join, so it's only its edge and its rim. */
export const FIGURES = {
  person: {height: 1.7, width: 0.6, said: '1.7 m'},
  hand: {height: 0.19, width: 0.11, said: '19 cm'},
  coin: {height: 0.024, width: 0.024, said: '2.4 cm'},
} as const

export function Figure({kind}: {kind: keyof typeof FIGURES}) {
  if (kind === 'coin')
    return (
      <svg className="figure" viewBox="0 0 24 24" aria-hidden="true">
        <g className="figure-line" strokeWidth="0.25">
          <circle cx="12" cy="12" r="11.85" />
          <circle cx="12" cy="12" r="10.6" />
        </g>
      </svg>
    )
  const isPerson = kind === 'person'
  const line = isPerson ? 0.55 : 1
  const layer = (more: number, className: string) => (
    <g className={className}>
      {(isPerson ? PERSON : HAND).map(([path, width]) => (
        <path key={path} d={path} strokeWidth={width + 2 * more} />
      ))}
      <path d={isPerson ? TORSO : PALM} strokeWidth={0.6 + 2 * more} className="filled" />
      {isPerson && (
        <ellipse
          cx="30"
          cy="11.6"
          rx={7.6 + more}
          ry={10.4 + more}
          strokeWidth="0"
          className="filled"
        />
      )}
    </g>
  )
  return (
    <svg className="figure" viewBox={isPerson ? '0 0 60 170' : '0 0 110 190'} aria-hidden="true">
      {layer(line, 'figure-line')}
      {layer(0, 'figure-inside')}
    </svg>
  )
}
