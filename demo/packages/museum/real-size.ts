/**
 * How tall a work really is, as its picture shows it, from the museum's measurements.
 *
 * **A record can hold a dozen measurements, and the picture shows one of them:** a painting without
 * its frame, a scroll without its mount, a plate face on, a rug on its side. The shape of the work
 * in the picture says which: a measurement fits when it's as wide for its height as the work in the
 * picture is.
 */

/** One of the museum's measurements of a work, in meters. */
export type Extent = {height?: number; width?: number; depth?: number; length?: number}

/** Every measurement in a record, by the museum's own name for it: `unframed`, `sheet`. */
export type Extents = Readonly<Record<string, Extent>>

export type Pictured = {
  /** How wide the work is for its height, as pictured. */
  shape: number
  /** A painting, a sheet or a cloth, and not a solid thing. */
  flat: boolean
}

export type RealSize = {
  /** How tall the work is as pictured, in meters. */
  height: number
  /** The measurement it came from: `unframed height`. */
  from: string
  /** How far the measurement's shape is from the picture's: 0 is exact, 0.1 about a tenth. */
  off: number
}

/** The museum's names for a part of a work, or for something around it. */
const PART =
  /^(former|matted|mat size|with mat|text area|knob diam|handle|top|head|blade|grip|quillions|guard|tip|barrel|scabbard|bag|applicator|body|foot|rim|folio|stand|platform|figure|disk|panel|frame|(inner|outer) brocade|inner diameter|(first|second|third) section|base|shade|lid|container|part [2-9]|each (panel|screen)|panel \(each\)|oval opening|to borderline|diameter of .*)$/i

/**
 * Where two fit as well, the one that leaves out a frame, a mount or a mat. A sheet of paper is
 * pictured whole, with its margins.
 */
const ORDER = [
  /^unframed$/i,
  /^(sheet|paper|leaf|each leaf|image and sheet|platemark|plate)$/i,
  /^(painting|painting only|image|overall|no extent specified|average)$/i,
]
const orderOf = (name: string) => {
  const at = ORDER.findIndex((names) => names.test(name))
  return at < 0 ? ORDER.length : at
}

/** Two that differ by less than this fit as well as each other. */
const TIE = 0.03
/** How closely a flat work's measurement fits, or a round thing's seen face on. */
const FITS = 0.12
/** A solid thing is measured at its widest, and pictured at an angle, with its handles. */
const FITS_STANDING = 0.5
/** Any other way of seeing a solid thing has to fit this much better than its height does. */
const BETTER = 0.2
/** Much wider than it's high, so when it looks round or square it's seen face on. */
const SHALLOW = 0.5
/** So thin that its height says nothing of how it's pictured: a mirror's, a base plate's. */
const THIN = 0.15

type Side = {value: number; from: string}
type Fit = RealSize & {order: number}

const apart = (a: number, b: number) => Math.abs(Math.log(a / b))
const nameOf = (name: string) =>
  /^no extent specified$/i.test(name) ? 'unlabeled' : name.toLowerCase()
/** `overall height`, but not `height height`. */
const said = (name: string, side: keyof Extent) =>
  nameOf(name).startsWith(side) ? nameOf(name) : `${nameOf(name)} ${side}`

/** The closest, or the first in order of those that are as close. */
function best(fits: readonly Fit[], within: number): RealSize | null {
  const closest = Math.min(...fits.map(({off}) => off))
  if (!(closest <= within)) return null
  const [{height, from, off}] = fits
    .filter((fit) => fit.off <= closest + TIE)
    .sort((a, b) => a.order - b.order || a.off - b.off)
  return {height, from, off}
}

/**
 * #### Real Size
 * How tall a work is as its picture shows it, or `null` where no measurement fits.
 */
export function realSize(extents: Extents, {shape, flat}: Pictured): RealSize | null {
  const all = Object.entries(extents).filter(([, extent]) => Object.keys(extent).length > 0)
  const wholes = all.filter(([name]) => !PART.test(name))
  const use = wholes.length > 0 ? wholes : all
  const fit = (up: Side, across: number, order: number, height = up.value): Fit => ({
    height,
    from: up.from,
    off: apart(across / height, shape),
    order,
  })

  const faces = use.flatMap(([name, {height, width}]) =>
    height && width
      ? [
          {
            name,
            up: {value: height, from: said(name, 'height')},
            across: {value: width, from: said(name, 'width')},
          },
        ]
      : [],
  )
  const direct = best(
    faces.map(({name, up, across}) => fit(up, across.value, orderOf(name))),
    FITS,
  )
  if (direct) return direct

  if (flat) {
    const posed = faces.flatMap(({name, up, across}) => [
      // Front and back, or two pages, side by side.
      fit(up, 2 * across.value, 0),
      // Hung or laid the other way.
      fit(across, up.value, 1),
      // Two, one above the other, so the picture is twice as tall as either.
      {...fit(up, across.value, 2, 2 * up.value), from: `${up.from}, twice`},
      // Measured open and pictured closed.
      ...(/open/i.test(name) ? [fit(up, across.value / 2, 0)] : []),
    ])
    const flatFit = best(posed, FITS)
    if (flatFit) return flatFit
  }

  // `diameter` can be the name of a height and a width together, or of one side alone.
  const isRound = ([name, extent]: [string, Extent]) =>
    /^(outer )?diameter$/i.test(name) && Object.keys(extent).length === 1
  const round = use
    .filter(isRound)
    .map(([name, extent]): Side => ({value: Object.values(extent)[0], from: name.toLowerCase()}))
  const sides = (side: keyof Extent) =>
    use
      .filter((entry) => !isRound(entry))
      .flatMap(([name, {[side]: value}]): Side[] =>
        value ? [{value, from: said(name, side)}] : [],
      )
  const across = [...sides('width'), ...sides('depth'), ...sides('length'), ...round]
  const heights = sides('height')
  const thin = heights.every((up) => across.every((wide) => up.value < THIN * wide.value))

  // Seen from the side, whichever side it is, alone or with its pair.
  const standing = best(
    heights.flatMap((up) => [
      ...across.map((wide) => fit(up, wide.value, 0)),
      ...across.map((wide) => fit(up, 2 * wide.value, 1)),
    ]),
    FITS_STANDING,
  )
  // Seen face on, or from above.
  const faceOn = best(
    [
      ...round.map((side) => fit(side, side.value, 0)),
      ...(heights.length === 0 ? round.map((side) => fit(side, 2 * side.value, 1)) : []),
      ...faces
        .filter(({up, across: wide}) => up.value < SHALLOW * wide.value)
        .map(({across: wide}) => fit(wide, wide.value, 0)),
      ...(thin
        ? across.flatMap((up) =>
            across.filter((wide) => wide !== up).map((wide) => fit(up, wide.value, 1)),
          )
        : []),
    ],
    BETTER,
  )
  if (standing && !(faceOn && faceOn.off + BETTER < standing.off)) return standing
  if (faceOn) return faceOn
  if (heights.length > 0 && across.length > 0) return null

  // One measurement, and nothing to hold it against.
  const [height] = heights
  if (height) return {height: height.value, from: height.from, off: 0}
  if (across.length !== 1) return null
  const [only] = across
  // A spoon or a sword lies at a slant, and its length runs from corner to corner.
  return /length$/.test(only.from)
    ? {height: only.value / Math.hypot(1, shape), from: only.from, off: 0}
    : {height: only.value / shape, from: only.from, off: 0}
}

/** Where the work is in its picture, in shares of the picture, from the top left. */
export type Outline = {x: number; y: number; width: number; height: number}

/** What `data/pictures.json` holds for a work, by accession number. */
export type Picture = {
  /** The picture's address and its own size in pixels. Missing where the museum has no picture. */
  url?: string
  width?: number
  height?: number
  /** Where the work was found in it, unless it fills it: left, top, width and height. */
  found?: readonly [number, number, number, number]
  /** The work stands in front of a plain backdrop, so what was found is the work itself. */
  backdrop?: true
  /** The museum's measurements, in meters. */
  measured: Extents
}

/** What `data/sizes-by-hand.json` holds for the works the rule reads wrongly. */
export type ByHand =
  | {none: string}
  | {
      /** The measurement and its side, in the museum's own words. */
      from: string
      /** What to multiply it by, for one that isn't the height itself. */
      scale?: number
      why: string
      /** `null` where the work fills the picture, whatever was found. */
      outline?: readonly [number, number, number, number] | null
    }

/** The fields of a `catalog` that this works out. */
export type PictureFields = {
  imageUrl?: string
  imageWidth?: number
  imageHeight?: number
  imageOutline?: Outline
  realHeight?: number
  realHeightFrom?: string
  realHeightNote?: string
}

const FLAT =
  /^(Painting|Print|Drawing|Photograph|Manuscript|Textile|Calligraphy|Portfolio|Embroidery|Lace|Garment|Bound Volume|Tapestry|Velvet)$/

const outlineOf = ([x, y, width, height]: readonly [number, number, number, number]): Outline => ({
  x,
  y,
  width,
  height,
})

/** A measurement named by hand: `unframed width`, or `diameter` where it has the one side. */
function measurement(extents: Extents, from: string): number {
  for (const [name, extent] of Object.entries(extents)) {
    for (const [side, value] of Object.entries(extent)) if (from === `${name} ${side}`) return value
    const values = Object.values(extent)
    if (from === name && values.length === 1) return values[0]
  }
  throw new Error(`the record has no "${from}"`)
}

/**
 * #### Picture Fields Of
 * A work's picture and its real height, as its `catalog` holds them. One with no height says why.
 */
export function pictureFieldsOf(
  {url, width, height, found, backdrop, measured}: Picture,
  objectType: string,
  byHand?: ByHand,
): PictureFields {
  const image = url ? {imageUrl: url, imageWidth: width, imageHeight: height} : {}
  const none = (why: string) => ({...image, realHeightNote: why})
  const sized = (meters: number, from: string, outline?: Outline, note?: string) => ({
    ...image,
    ...(outline ? {imageOutline: outline} : {}),
    // Half a millimeter is closer than anyone measured.
    realHeight: Math.round(meters * 1000) / 1000,
    realHeightFrom: from.replace(/^no extent specified/i, 'unlabeled'),
    ...(note ? {realHeightNote: note} : {}),
  })

  const flat = FLAT.test(objectType)
  if (byHand) {
    if ('none' in byHand) return none(byHand.none)
    const {from, scale = 1, why, outline} = byHand
    const drawn = outline === undefined ? (backdrop && !flat ? found : undefined) : outline
    const meters = measurement(measured, from) * scale
    return sized(meters, from, drawn ? outlineOf(drawn) : undefined, why)
  }
  if (Object.values(measured).every((extent) => Object.keys(extent).length === 0))
    return none('The museum records no size.')
  if (!width || !height) return none('No picture to fit a measurement to.')

  const read = (outline?: Outline) => ({
    outline,
    size: realSize(measured, {
      shape: outline ? (outline.width * width) / (outline.height * height) : width / height,
      flat,
    }),
  })
  const [whole, within] = [read(), found ? read(outlineOf(found)) : undefined]
  // A flat work usually fills its picture. A solid one stands in front of a backdrop.
  const [usual, other] =
    within && backdrop && !flat ? ([within, whole] as const) : ([whole, within] as const)
  const better =
    other?.size &&
    (!usual.size || (flat && usual.size.off > 0.05 && other.size.off < usual.size.off - 0.04))
  const {outline, size} = better ? other : usual
  return size
    ? sized(size.height, size.from, outline)
    : none('None of the museum’s measurements fits the picture.')
}
