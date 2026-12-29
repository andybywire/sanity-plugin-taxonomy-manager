import {pictureAt, pictureSet, type Photo} from '../../lib/photo.ts'

/**
 * #### Picture
 * A photograph, in as many sizes as it's shown at. `alt` is empty only where it's drawing, beside
 * a guide's own name.
 */
export const Picture = ({
  photo,
  width,
  sizes,
  drawing = false,
  first = false,
}: {
  photo: Photo
  /** The widest it's shown, in CSS pixels. */
  width: number
  sizes?: string
  drawing?: boolean
  /** Whether it's at the top of the page, and shouldn't wait to be scrolled to. */
  first?: boolean
}) => (
  // Next's own image component would copy each one onto this server.
  <img
    src={pictureAt(photo, width)}
    srcSet={sizes && pictureSet(photo)}
    sizes={sizes}
    alt={drawing ? '' : photo.alt}
    style={{objectPosition: photo.focus}}
    loading={first ? 'eager' : 'lazy'}
    decoding="async"
  />
)

/** #### Credit: whose a photograph is, and what its license lets others do. */
export function Credit({photo: {credit}}: {photo: Photo}) {
  const {author, license, licenseUrl, page} = credit
  return (
    <>
      Photo: {page ? <a href={page}>{author}</a> : author || 'no credit recorded'}
      {license && <>, {licenseUrl ? <a href={licenseUrl}>{license}</a> : license}</>}
      {page && ', from Wikimedia Commons'}
    </>
  )
}
