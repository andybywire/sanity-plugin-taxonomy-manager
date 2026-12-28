/**
 * #### Drawing
 * One plain line drawing for each product type, so that nobody takes it for a real product. Each
 * stands on the same line, y=76, and is drawn in the color around it.
 */
const DRAWINGS: Readonly<Record<string, React.ReactNode>> = {
  'Bar Soap': (
    <>
      <rect x="8" y="44" width="64" height="32" rx="9" />
      <rect x="18" y="52" width="44" height="16" rx="4" />
    </>
  ),
  // A round bar and its lather.
  'Shampoo Bar': (
    <>
      <path d="M12 56v10c0 6 12 10 28 10s28-4 28-10V56" />
      <ellipse cx="40" cy="56" rx="28" ry="9" />
      <circle cx="30" cy="35" r="8" />
      <circle cx="47" cy="27" r="6" />
      <circle cx="51" cy="42" r="3.5" />
      <circle cx="35" cy="17" r="4" />
    </>
  ),
  // The same bar, with hair combed smooth over it.
  'Conditioner Bar': (
    <>
      <path d="M12 56v10c0 6 12 10 28 10s28-4 28-10V56" />
      <ellipse cx="40" cy="56" rx="28" ry="9" />
      <path d="M24 40c-7-9 7-17 0-28M40 40c-7-9 7-17 0-28M56 40c-7-9 7-17 0-28" />
    </>
  ),
  'Face Oil': (
    <>
      <rect x="24" y="38" width="32" height="38" rx="5" />
      <path d="M32 38v-8h16v8M34 30V20c0-14 12-14 12 0v10M40 38v24" />
      <path d="M24 54h32" />
    </>
  ),
  'Face Cleanser': (
    <>
      <path d="M20 8h40l-6 54H26z" />
      <rect x="28" y="62" width="24" height="14" />
      <path d="M20 16h40M30 32h20M31 40h18" />
    </>
  ),
  Mask: (
    <>
      <rect x="8" y="48" width="48" height="28" rx="4" />
      <path d="M8 57h48M30 48l28-38 10 7-27 31" />
    </>
  ),
  'Hair Styling': (
    <>
      <path d="M24 76V46c0-8 8-6 8-14h16c0 8 8 6 8 14v30z" />
      <path d="M32 32V20h22v8H48v4M32 24H22l-4 8M54 24h8" />
      <path d="M24 58h32" />
    </>
  ),
  Shaving: (
    <>
      <path d="M37 24h6v52h-6z" />
      <path d="M18 12h44v8c0 4-44 4-44 0z" />
      <path d="M37 50h6M37 57h6M37 64h6" />
    </>
  ),
  Deodorant: (
    <>
      <rect x="22" y="40" width="36" height="36" rx="3" />
      <path d="M26 40V28c0-14 28-14 28 0v12M22 64h36" />
    </>
  ),
  Toothpaste: (
    <>
      <rect x="16" y="26" width="48" height="50" rx="7" />
      <rect x="20" y="14" width="40" height="12" />
      <circle cx="29" cy="66" r="4" />
      <circle cx="41" cy="66" r="4" />
      <circle cx="52" cy="65" r="4" />
      <circle cx="35" cy="55" r="4" />
      <circle cx="47" cy="55" r="4" />
    </>
  ),
  'Tools and Accessories': (
    <>
      <path d="M36 34h8l2 42H34z" />
      <rect x="36" y="6" width="8" height="28" />
      <path d="M36 9H24M36 15H24M36 21H24M36 27H24M24 6v24" />
    </>
  ),
  'Lip Balm': (
    <>
      <rect x="26" y="50" width="28" height="26" />
      <path d="M30 50V34l20-12v28M26 58h28" />
    </>
  ),
  'Body Moisturizer': (
    <>
      <rect x="8" y="42" width="64" height="34" rx="5" />
      <rect x="5" y="28" width="70" height="14" />
      <path d="M20 58h40" />
    </>
  ),
  // An open jar, with its grit in a heap.
  Scrub: (
    <>
      <path d="M12 42v28c0 4 2 6 6 6h44c4 0 6-2 6-6V42z" />
      <path d="M18 42c6-18 38-18 44 0" />
      <path
        d="M32 35h.1M42 32h.1M51 37h.1M40 24h.1M24 54h.1M36 52h.1M48 55h.1M58 52h.1M30 65h.1M43 65h.1M55 64h.1"
        strokeWidth="4.5"
      />
    </>
  ),
}

export const Drawing = ({kind}: {kind: string}) => (
  <svg
    className="drawing"
    viewBox="0 0 80 80"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    {DRAWINGS[kind] ?? <rect x="14" y="20" width="52" height="56" />}
  </svg>
)
