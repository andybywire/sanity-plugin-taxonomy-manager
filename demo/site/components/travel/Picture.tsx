import type {CSSProperties} from 'react'

import {pictureAt, pictureSet, type Photo, type Range} from '../../lib/photo.ts'
import type {Guide} from '../../lib/travel.ts'

export type Size = {
  /** How wide it's shown, as CSS has it. A box taller than its picture needs a wider one. */
  sizes: string
  range: Range
}

/**
 * #### Picture
 * A photograph, fetched at the size it's shown. `alt` is empty only where it's drawing, beside a
 * guide's own name.
 */
export const Picture = ({
  photo,
  size: {sizes, range},
  drawing = false,
  first = false,
}: {
  photo: Photo
  size: Size
  drawing?: boolean
  /** Whether it's at the top of the page, and shouldn't wait to be scrolled to. */
  first?: boolean
}) => (
  // The frame is what it's cropped to. The styles center it on its hotspot there, at any size.
  <span
    className="frame"
    style={
      {
        '--x': photo.focus.x,
        '--y': photo.focus.y,
        '--shape': photo.kept.width / photo.kept.height,
      } as CSSProperties
    }
  >
    {/* Next's own component would copy each one onto this server. Sanity sizes them already. */}
    <img
      src={pictureAt(photo, range[0])}
      srcSet={pictureSet(photo, range)}
      sizes={sizes}
      alt={drawing ? '' : photo.alt}
      loading={first ? 'eager' : 'lazy'}
      fetchPriority={first ? 'high' : undefined}
      decoding="async"
    />
  </span>
)

/**
 * #### Ahead
 * Asks for a picture before the page is laid out, on screens that show it. A page has some that
 * only a phone draws and some that only a wider screen does, so neither can simply go first.
 */
export const Ahead = ({
  photo,
  size: {sizes, range},
  media,
}: {
  photo: Photo
  size: Size
  media: string
}) => (
  <link
    rel="preload"
    as="image"
    imageSrcSet={pictureSet(photo, range)}
    imageSizes={sizes}
    media={media}
    fetchPriority="high"
  />
)

/**
 * #### No Picture
 * What a guide without a photograph has in its place: its region, in type, on black. It's meant to
 * look chosen, since some places are better not shown. Only drawing, because the region is in
 * words elsewhere.
 */
export function NoPicture({guide, line = false}: {guide: Guide; line?: boolean}) {
  const name = guide.region || guide.country
  // The type is as large as its longest line lets it be.
  const longest = line ? name.length : Math.max(...name.split(/\s+/).map(({length}) => length))
  return (
    <span
      className={line ? 'no-picture is-line' : 'no-picture'}
      style={{'--longest': longest} as CSSProperties}
      aria-hidden="true"
    >
      <span>{name}</span>
    </span>
  )
}

const isCommons = (page: string) => page.startsWith('https://commons.wikimedia.org/')

/** #### Credit: whose a photograph is, and what its license lets others do. */
export function Credit({photo: {credit}}: {photo: Photo}) {
  const {author, license, licenseUrl, page} = credit
  return (
    <>
      Photo: {page ? <a href={page}>{author}</a> : author || 'no credit recorded'}
      {license && <>, {licenseUrl ? <a href={licenseUrl}>{license}</a> : license}</>}
      {page && isCommons(page) && ', from Wikimedia Commons'}
    </>
  )
}
