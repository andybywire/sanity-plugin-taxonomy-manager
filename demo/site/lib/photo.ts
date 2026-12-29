/**
 * #### Photo
 * A guide's photograph, from its `image` field: the picture, what to keep in view when it's
 * cropped, and whose it is. Sanity makes each copy at the size it's shown, so the pages ask
 * nobody else for a picture. A guide with none has none: nothing stands in from anywhere else.
 */

/** The `image` field, as the site's query reads it. */
export type RawImage = {
  alt?: string | null
  /** The author. */
  credit?: string | null
  license?: string | null
  licenseUrl?: string | null
  /** The page it came from. */
  sourceUrl?: string | null
  hotspot?: {x?: number | null; y?: number | null} | null
  crop?: {
    top?: number | null
    bottom?: number | null
    left?: number | null
    right?: number | null
  } | null
  url?: string | null
  width?: number | null
  height?: number | null
}

export type Photo = {
  /** Read it through `pictureAt`. */
  url: string
  /** The part of the original an editor kept, in its pixels. No copy is wider than that. */
  kept: {left: number; top: number; width: number; height: number; isWhole: boolean}
  alt: string
  /** The place to center on when it's cropped, from 0 to 1 across and down what was kept. */
  focus: {x: number; y: number}
  /** Whose it is, as far as the field says. */
  credit: {author: string; license?: string; licenseUrl?: string; page?: string}
}

/** #### Photo Of: a guide's photograph, or `undefined` if its field has no picture. */
export function photoOf(image: RawImage | null | undefined): Photo | undefined {
  if (!image?.url || !image.width || !image.height) return undefined
  const {url, width, height, license, licenseUrl, sourceUrl} = image
  const {top, bottom, left, right} = {
    top: image.crop?.top ?? 0,
    bottom: image.crop?.bottom ?? 0,
    left: image.crop?.left ?? 0,
    right: image.crop?.right ?? 0,
  }
  // The hotspot is a place in the whole original, and the page only has what was kept of it.
  const within = (at: number | null | undefined, before: number, after: number) => {
    const place = ((at ?? 0.5) - before) / (1 - before - after)
    return at == null ? 0.5 : Math.round(Math.min(1, Math.max(0, place)) * 100) / 100
  }
  return {
    url,
    kept: {
      left: Math.round(left * width),
      top: Math.round(top * height),
      width: Math.round((1 - left - right) * width),
      height: Math.round((1 - top - bottom) * height),
      isWhole: top + bottom + left + right === 0,
    },
    alt: image.alt?.trim() ?? '',
    focus: {
      x: within(image.hotspot?.x, left, right),
      y: within(image.hotspot?.y, top, bottom),
    },
    credit: {
      author: image.credit?.trim() ?? '',
      ...(license ? {license} : {}),
      ...(licenseUrl ? {licenseUrl} : {}),
      ...(sourceUrl ? {page: sourceUrl} : {}),
    },
  }
}

/** #### Picture At: the address of a photograph this many pixels wide, or as wide as there is. */
export function pictureAt({url, kept}: Photo, width: number): string {
  const address = new URL(url)
  const {left, top, isWhole} = kept
  address.search = new URLSearchParams({
    ...(isWhole ? {} : {rect: [left, top, kept.width, kept.height].join()}),
    w: String(Math.min(width, kept.width)),
    fit: 'max',
    auto: 'format',
    q: '70',
  }).toString()
  return address.href
}

/** Close enough together that a screen never fetches much more than it shows. */
const WIDTHS = [180, 270, 400, 600, 900, 1300, 1920]

/** The narrowest and widest a picture is ever shown, in a screen's own pixels. */
export type Range = readonly [least: number, most: number]

/**
 * #### Picture Set
 * Its copies for screens of different sizes, as `srcset` has them. Only the ones its place on the
 * page could need, since the year has a hundred of these lists in it.
 */
export function pictureSet(photo: Photo, [least, most]: Range): string {
  const enough = WIDTHS.findIndex((width) => width >= most)
  return [
    ...new Set(
      WIDTHS.filter((width, at) => width >= least && (enough < 0 || at <= enough)).map((width) =>
        Math.min(width, photo.kept.width),
      ),
    ),
  ]
    .map((width) => `${pictureAt(photo, width)} ${width}w`)
    .join(', ')
}
