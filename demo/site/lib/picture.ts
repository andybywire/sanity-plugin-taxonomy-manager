/**
 * #### Picture
 * Addresses for copies of a picture, at the sizes the site's server makes. Plain functions, so that
 * the browser can ask ahead for just the copy that a page would.
 */

/** The widths the site's server makes, from `next.config.ts`. */
const WIDTHS = [32, 64, 120, 200, 300, 440, 640, 900, 1300]
const QUALITY = 72

export const pictureUrl = (url: string, width: number) =>
  `/_next/image?${new URLSearchParams({url, w: String(width), q: String(QUALITY)})}`

/** The least that's enough for a width in a screen's own pixels. */
export const enough = (width: number) =>
  WIDTHS.find((one) => one >= Math.ceil(width)) ?? WIDTHS.at(-1)!

/** How wide it's drawn in CSS pixels, on a phone and on a wider screen. */
export type Drawn = {phone: number; wide: number}

export type PictureSet = {src: string; srcSet: string; sizes: string}

/** #### Cover Set: a picture's copies for a place it fills, which may be another shape. */
export function coverSet(
  {url, width, height}: {url: string; width: number; height: number},
  drawn: Drawn,
): PictureSet {
  // A wide picture in a tall place is drawn wider than the place.
  const wider = Math.max(1, Math.min(2, width / height))
  const [phone, wide] = [drawn.phone * wider, drawn.wide * wider]
  // No more than one and a half times as many pixels: these are many, and small.
  const widths = [...new Set([phone, phone * 1.5, wide, wide * 1.5].map(enough))].sort(
    (a, b) => a - b,
  )
  return {
    src: pictureUrl(url, enough(wide)),
    srcSet: widths.map((one) => `${pictureUrl(url, one)} ${one}w`).join(', '),
    sizes: `(width < 900px) ${Math.ceil(phone)}px, ${Math.ceil(wide)}px`,
  }
}
