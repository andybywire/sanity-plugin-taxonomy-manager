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
  // The same bar, with no lather.
  'Conditioner Bar': (
    <>
      <path d="M12 56v10c0 6 12 10 28 10s28-4 28-10V56" />
      <ellipse cx="40" cy="56" rx="28" ry="9" />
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
      <path d="M24 76V54c0-9 9-9 9-18h14c0 9 9 9 9 18v22z" />
      <path d="M33 36v-8h14v8M35 28v-7H24V10h24c7 0 10 4 10 11l-11 7" />
      <path d="M24 12h-6v7h6M33 21c0 6-3 9-8 12" />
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
  // A tube with some squeezed out, so it isn't the face cleanser's.
  Toothpaste: (
    <>
      <rect x="4" y="42" width="7" height="34" />
      <path d="M11 43l34 3c6 1 8 5 11 8v10c-3 3-5 7-11 8l-34 3M20 53v12M27 54v10" />
      <rect x="56" y="54" width="5" height="10" />
      <path d="M61 59h6c8 0 8 11 0 11s-10 6-3 6h12" />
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
  // The moisturizer's jar, with grit in it.
  Scrub: (
    <>
      <rect x="8" y="42" width="64" height="34" rx="5" />
      <rect x="5" y="28" width="70" height="14" />
      <path
        d="M20 53h.1M33 51h.1M46 54h.1M60 51h.1M26 60h.1M40 62h.1M54 61h.1M19 68h.1M33 69h.1M47 70h.1M61 68h.1"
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
