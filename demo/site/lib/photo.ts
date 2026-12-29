/**
 * #### Photo
 * A guide's photograph: where its picture comes from, and whose it is. It's at Wikimedia Commons
 * until it has been uploaded, and then in Sanity, in the guide's `image` field. **`pictureAt` is
 * the only thing that knows which,** so the pages don't change when it moves.
 */

/**
 * What's known of a photograph, by its guide's slug: the package's `photos.json`, which was written
 * by hand from each one's page at Commons.
 */
export type PhotoRecord = {
  /** Its page there, which has its author, license and history. */
  page: string
  /** A copy of it 960 pixels wide. Its address gives the others'. */
  small: {url: string}
  /** The original's. */
  width: number
  author: string
  license: string
  licenseUrl: string
  alt: string
  /** What to keep in view when it's cropped, from 0 to 1. The middle, if it isn't said. */
  focalPoint?: {x: number; y: number}
}
export type PhotoRecords = Readonly<Record<string, PhotoRecord>>

/** The `image` field, as the site's query reads it. */
export type RawImage = {
  alt?: string | null
  /** The author. */
  credit?: string | null
  license?: string | null
  licenseUrl?: string | null
  /** Its page at Commons. */
  sourceUrl?: string | null
  hotspot?: {x?: number | null; y?: number | null} | null
  url?: string | null
  width?: number | null
}

export type Photo = {
  source: 'commons' | 'sanity'
  /** Read it through `pictureAt`. */
  url: string
  /** The original's, which no copy is wider than. */
  width: number
  alt: string
  /** What to keep in view when it's cropped, as CSS has it: "50% 40%". */
  focus: string
  /** Whose it is. Only the words, where the license and page aren't known. */
  credit: {
    author: string
    license?: string
    licenseUrl?: string
    page?: string
  }
}

/** #### Photo Of: a guide's photograph, from its own field if it's there, or from Commons. */
export function photoOf(
  image: RawImage | null | undefined,
  record: PhotoRecord | undefined,
): Photo | undefined {
  const known = record && {
    author: record.author,
    license: record.license,
    licenseUrl: record.licenseUrl,
    page: record.page,
  }
  if (image?.url) {
    const said = image.credit?.trim() ?? ''
    const {license, licenseUrl, sourceUrl} = image
    const own = {
      author: said,
      ...(license ? {license} : {}),
      ...(licenseUrl ? {licenseUrl} : {}),
      ...(sourceUrl ? {page: sourceUrl} : {}),
    }
    // An editor may have changed the picture since. The record is only for the one it names.
    const isKnown = known && said.includes(known.author)
    const {x, y} = image.hotspot ?? {}
    return {
      source: 'sanity',
      url: image.url,
      width: image.width ?? Infinity,
      alt: image.alt?.trim() || (isKnown ? record.alt : ''),
      focus: focus(x, y),
      credit: isKnown ? {...known, ...own} : own,
    }
  }
  if (!record || !known) return undefined
  const {small, width, alt, focalPoint} = record
  return {
    source: 'commons',
    url: small.url,
    width,
    alt,
    focus: focus(focalPoint?.x, focalPoint?.y),
    credit: known,
  }
}

const focus = (x?: number | null, y?: number | null) =>
  `${Math.round((x ?? 0.5) * 100)}% ${Math.round((y ?? 0.5) * 100)}%`

/** The widths Commons makes copies at. It refuses others. */
const COMMONS_WIDTHS = [250, 330, 500, 960, 1280, 1920, 3840]

/** The width of the copy that `pictureAt` gives. */
const widthAt = ({source, width}: Photo, wanted: number): number => {
  if (source === 'sanity') return Math.min(wanted, width)
  const offered = COMMONS_WIDTHS.filter((one) => one < width)
  return offered.find((one) => one >= wanted) ?? offered.at(-1) ?? width
}

/**
 * #### Picture At
 * The address of a photograph at least this wide, or as wide as there is.
 */
export function pictureAt(photo: Photo, wanted: number): string {
  const address = new URL(photo.url)
  const width = widthAt(photo, wanted)
  address.search =
    photo.source === 'sanity'
      ? new URLSearchParams({w: String(width), fit: 'max', auto: 'format'}).toString()
      : ''
  return photo.source === 'sanity'
    ? address.href
    : address.href.replace(/\/\d+px-(?=[^/]*$)/, `/${width}px-`)
}

/** #### Picture Set: its copies for screens of different sizes, as `srcset` has them. */
export const pictureSet = (photo: Photo): string =>
  [...new Set([500, 960, 1280, 1920].map((wanted) => widthAt(photo, wanted)))]
    .map((width) => `${pictureAt(photo, width)} ${width}w`)
    .join(', ')
