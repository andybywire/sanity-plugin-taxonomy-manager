import type {CSSProperties} from 'react'

import type {Picture as OnePicture} from '../../lib/museum.ts'

/** The widths the site's server makes, from `next.config.ts`. */
const WIDTHS = [32, 64, 120, 200, 300, 440, 640, 900, 1300]
const QUALITY = 72

const at = (url: string, width: number) =>
  `/_next/image?${new URLSearchParams({url, w: String(width), q: String(QUALITY)})}`

/** The least that's enough for a width in a screen's own pixels. */
const enough = (width: number) => WIDTHS.find((one) => one >= Math.ceil(width)) ?? WIDTHS.at(-1)!

/** How wide it's drawn in CSS pixels, on a phone and on a wider screen. */
export type Drawn = {phone: number; wide: number}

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
      src={at(url, enough(wide))}
      srcSet={widths.map((one) => `${at(url, one)} ${one}w`).join(', ')}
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
