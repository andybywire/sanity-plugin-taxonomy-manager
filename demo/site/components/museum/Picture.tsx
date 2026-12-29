import type {CSSProperties} from 'react'

import {FOCUS, largeUrl} from '../../lib/front.ts'
import {coverSet, enough, pictureUrl, type Drawn} from '../../lib/picture.ts'
import type {Picture as OnePicture} from '../../lib/museum.ts'

export type {Drawn}

/**
 * #### Picture
 * A work's picture from its own museum, at about the size it's drawn. With `cropped`, only the
 * work is shown, and none of the backdrop it was photographed on.
 */
export function Picture({
  picture,
  drawn,
  alt = '',
  cropped = false,
  first = false,
}: {
  picture: OnePicture
  drawn: Drawn
  /** Empty where the title is beside it. */
  alt?: string
  cropped?: boolean
  /** On the first screen, so it's asked for at once. */
  first?: boolean
}) {
  const {url, width, height, outline} = picture
  const crop = cropped ? outline : undefined
  // A cropped picture is larger than what's seen of it.
  const [phone, wide] = [drawn.phone, drawn.wide].map((one) => one / (crop?.width ?? 1))
  const widths = [...new Set([phone, phone * 2, wide, wide * 2].map(enough))].sort((a, b) => a - b)
  const style: CSSProperties | undefined = crop && {
    position: 'absolute',
    width: `${100 / crop.width}%`,
    height: `${100 / crop.height}%`,
    left: `${(-100 * crop.x) / crop.width}%`,
    top: `${(-100 * crop.y) / crop.height}%`,
    maxWidth: 'none',
  }
  return (
    <img
      src={pictureUrl(url, enough(wide))}
      srcSet={widths.map((one) => `${pictureUrl(url, one)} ${one}w`).join(', ')}
      sizes={`(width < 900px) ${Math.ceil(phone)}px, ${Math.ceil(wide)}px`}
      width={width}
      height={height}
      alt={alt}
      loading={first ? 'eager' : 'lazy'}
      decoding="async"
      style={style}
    />
  )
}

/**
 * #### Cover
 * A picture that fills whatever holds it, with the work in the middle of what's seen.
 */
export function Cover({
  picture,
  drawn,
  alt = '',
}: {
  picture: OnePicture
  /** How wide its place is, in CSS pixels. */
  drawn: Drawn
  alt?: string
}) {
  const {url, width, height} = picture
  const focus = focusOf(picture)
  return (
    <img
      className="cover"
      {...coverSet({url, width, height}, drawn)}
      width={width}
      height={height}
      alt={alt}
      loading="lazy"
      decoding="async"
      style={focus ? {objectPosition: focus} : undefined}
    />
  )
}

/** What to keep in sight when a picture is cropped, as `object-position` has it. */
const focusOf = ({url, outline}: OnePicture): string | undefined =>
  FOCUS[url.split('/').at(-2)!] ??
  // Nearer the top of a work than its middle, since that's where a head is.
  (outline &&
    `${Math.round((outline.x + outline.width / 2) * 100)}% ${Math.round((outline.y + outline.height * 0.3) * 100)}%`)

/** The widths a large picture comes in. */
const LARGE = [900, 1300, 2000, 2900]

/**
 * #### Large
 * A picture that leads its page, as sharp as its museum has it. A small copy is there almost at
 * once, and the large one is drawn over it.
 */
export function Large({
  picture,
  sizes,
  alt = '',
}: {
  picture: OnePicture
  /** How wide it's drawn, as `sizes` has it. */
  sizes: string
  alt?: string
}) {
  const large = largeUrl(picture)
  const focus = focusOf(picture)
  const {width, height} = picture
  const shared = {width, height, style: focus ? {objectPosition: focus} : undefined}
  return (
    <>
      <img {...shared} src={pictureUrl(picture.url, 640)} alt="" fetchPriority="high" />
      <img
        {...shared}
        src={pictureUrl(large, 1300)}
        srcSet={LARGE.map((one) => `${pictureUrl(large, one)} ${one}w`).join(', ')}
        sizes={sizes}
        alt={alt}
        fetchPriority="high"
      />
    </>
  )
}
