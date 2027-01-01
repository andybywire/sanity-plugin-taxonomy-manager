import type {DemoPackage} from './registry.ts'

/** An icon on a grid of 16, so that its edges are sharp in a browser's tab. */
const draw = (color: string, shapes: string, corner = 0) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="${corner}" fill="${color}"/>${shapes}</svg>`

/**
 * #### Demo Icons
 * Each package's icon: its site's favicon, and its workspace's in Studio. Each is one shape its site
 * is known by, in the site's color. Plain text, so that the sites and the Studio can both read it.
 */
const icons: Record<DemoPackage['name'], string> = {
  // A wayfinding sign, as in the library's own header.
  health: draw(
    '#1b4375',
    '<rect x="1.5" y="1.5" width="13" height="13" rx="1.5" fill="none" stroke="#fff"/><path fill="#fff" d="M8 3.5 12 7.9l-1.5 1.4L9 7.7v4.8H7V7.7L5.5 9.3 4 7.9z"/>',
    3,
  ),
  // Harrow Lake's H, in its wide capitals. It's also two sides that one thing joins.
  university: draw('#0b4f3c', '<path fill="#fff" d="M1.5 3H6v3.5h4V3h4.5v10H10V9.5H6V13H1.5z"/>'),
  // A bottle, in the blank of the shop's sentence.
  shop: draw(
    '#e8502a',
    '<path fill="#1c1310" d="M6.5 1h3v2h-3zM7 3h2v1.5H7zM6 4h4a1.5 1.5 0 0 1 1.5 1.5V12h-7V5.5A1.5 1.5 0 0 1 6 4zM1 13.5h14V15H1z"/><path fill="#e8502a" d="M6 7h4v3H6z"/>',
  ),
  // Three seasons, as the year draws them.
  travel: draw('#ffd21f', '<path fill="#111" d="M1 2h7v3H1zM5 6.5h7v3H5zM8 11h7v3H8z"/>'),
  // Rooms, and the doors between them.
  museum: draw(
    '#fff',
    '<path fill="#6e1127" d="M1.5 1.5h7v5h-7zM10 1.5h4.5v8H10zM1.5 8h7v6.5h-7zM10 11h4.5v3.5H10zM4 6h2v3H4zM8 10h3v2H8zM11.5 9h2v3h-2z"/>',
  ),
  // A dolmen. Human Past has no site, and this is the color that was kept for one.
  'human-past': draw(
    '#3a1a66',
    '<path fill="#fff" d="M1 4.5 14.5 2.5 15 5.5 1.5 7.5zM3 8.2l3-.45V14H3zM10 7.150l3-.45V14h-3z"/>',
  ),
}

/** #### Icon Url: a package's icon as an address, for a page's favicon or an image's `src`. */
export const iconUrl = (name: DemoPackage['name']) =>
  `data:image/svg+xml,${encodeURIComponent(icons[name])}`
