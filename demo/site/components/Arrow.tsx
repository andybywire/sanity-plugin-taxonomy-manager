const TURN = {up: 0, on: 90} as const

/** A highway sign's arrow: up to somewhere broader, or onward. Always beside words. */
export function Arrow({to}: {to: keyof typeof TURN}) {
  return (
    <svg
      className="arrow"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{transform: `rotate(${TURN[to]}deg)`}}
    >
      <path d="M12 2.2 21.4 12.4 18.2 15.4 14.2 11.1V22H9.8V11.1L5.8 15.4 2.6 12.4Z" />
    </svg>
  )
}
