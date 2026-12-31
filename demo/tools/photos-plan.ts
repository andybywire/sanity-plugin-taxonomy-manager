import {isDeepStrictEqual} from 'node:util'

import type {ImportDocument} from './manifest.ts'
import {publishedId} from './reset.ts'
import type {StoredDocument} from './update-plan.ts'

/** A size Commons serves, as its API gives it. */
export type PhotoSize = {url: string; width: number; height: number}

/** One entry of a package's `photos.json`: a picture on Wikimedia Commons, and what it needs. */
export type Photo = {
  /** Its title on Commons, `File:` included. It names the upload, so a rerun finds it. */
  file: string
  /** Its page there, with its license. */
  page: string
  /** About 1,920 pixels wide, which is what gets uploaded. */
  large: PhotoSize
  small: PhotoSize
  /** The original's size. */
  width: number
  height: number
  author: string
  license: string
  licenseUrl: string
  alt: string
  /** The subject, from the top left, each 0 to 1. Without one, the middle. */
  focalPoint?: {x: number; y: number}
}
/** A package's photographs, by document slug. */
export type Photos = Readonly<Record<string, Photo>>

/** What an uploaded asset's `source.name` says when it came from here. */
export const SOURCE = 'wikimedia-commons'
/** An image already in the dataset, as far as this reads it. */
export type PhotoAsset = {_id: string; source: {name?: string; id?: string} | null}

/** Commons asks for one request at a time, and not many of them. */
export const GAP = 4_000

const LICENSE = /^(?:Public domain|CC0 1\.0|CC BY(?:-SA)? \d\.\d(?: [A-Z]{2})?)$/
const isWikimedia = (address: string) => {
  if (!URL.canParse(address)) return false
  const {protocol, hostname} = new URL(address)
  return protocol === 'https:' && hostname.endsWith('.wikimedia.org')
}

const slugOf = (document: ImportDocument) => (document.slug as {current?: string})?.current ?? ''

/**
 * #### Check Photos
 * What's wrong with a package's list, before anything is downloaded: a document without a
 * photograph, one for no document, a missing credit or alternative text, or a license that isn't
 * public domain, CC0, CC BY or CC BY-SA.
 *
 * @param documents - the documents that should each have one
 */
export function checkPhotos(photos: Photos, documents: readonly ImportDocument[]): string[] {
  const problems: string[] = []
  const slugs = new Set(documents.map(slugOf))
  for (const slug of slugs) if (!photos[slug]) problems.push(`${slug} has no photograph`)
  const used = new Map<string, string>()
  for (const [slug, photo] of Object.entries(photos)) {
    if (!slugs.has(slug)) problems.push(`${slug} isn't a document that takes a photograph`)
    for (const field of ['file', 'author', 'licenseUrl', 'alt'] as const)
      if (!photo[field]?.trim()) problems.push(`${slug} has no ${field}`)
    if (!LICENSE.test(photo.license))
      problems.push(`${slug}: "${photo.license}" isn't an allowed license`)
    if (!isWikimedia(photo.page)) problems.push(`${slug}: its page isn't on Wikimedia`)
    if (!isWikimedia(photo.large.url)) problems.push(`${slug}: large isn't on Wikimedia`)
    if (!isWikimedia(photo.small.url)) problems.push(`${slug}: small isn't on Wikimedia`)
    const {x, y} = photo.focalPoint ?? {x: 0.5, y: 0.5}
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1))
      problems.push(`${slug}: its focal point is outside the picture`)
    const other = used.get(photo.file)
    if (other) problems.push(`${slug} has the same photograph as ${other}`)
    else used.set(photo.file, slug)
  }
  return problems
}

export type PhotoStep = {
  slug: string
  id: string
  /** The revision the step was worked out from. A later one refuses it. */
  rev: string
  photo: Photo
  /** The upload an earlier run left, or `null` to download it and upload it. */
  asset: string | null
}
export type PhotoPlan = {
  steps: PhotoStep[]
  /** Documents left alone, and why. */
  left: {slug: string; why: string}[]
}

/**
 * #### Plan Photos
 * Which documents get their photograph. **One that has any image already is left alone,** since it
 * may be someone's own choice, and so is one with a draft or a release version, which would undo it
 * when published. An upload is found again by its Commons file, so a rerun never sends it twice.
 */
export function planPhotos(
  photos: Photos,
  documents: readonly ImportDocument[],
  stored: readonly StoredDocument[],
  assets: readonly PhotoAsset[],
): PhotoPlan {
  const uploaded = new Map(
    assets.flatMap(({_id, source}) =>
      source?.name === SOURCE && source.id ? [[source.id, _id] as const] : [],
    ),
  )
  const plan: PhotoPlan = {steps: [], left: []}
  for (const document of documents) {
    const slug = slugOf(document)
    const photo = photos[slug]
    if (!photo) continue
    const held = stored.find(({_id}) => _id === document._id)
    const copy = stored.find(({_id}) => _id !== document._id && publishedId(_id) === document._id)
    const asset = uploaded.get(photo.file) ?? null
    const image = held?.image as {asset?: {_ref?: string}} | null | undefined
    const why = !held
      ? "it isn't in the dataset"
      : copy
        ? `it has an unpublished copy, ${copy._id}`
        : image
          ? asset && image.asset?._ref === asset
            ? 'it has this photograph already'
            : 'it has an image already'
          : null
    if (why || !held) plan.left.push({slug, why: why!})
    else plan.steps.push({slug, id: held._id, rev: held._rev, photo, asset})
  }
  return plan
}

/** How much of the picture a hotspot covers, unless an edge is nearer. */
const HOTSPOT = 0.3
const within = (at: number) => Math.round(Math.min(HOTSPOT, 2 * at, 2 * (1 - at)) * 1000) / 1000

/** #### Image Of: a photograph as a document's `image` field holds it (`imageField`). */
export function imageOf(photo: Photo, asset: string) {
  const {focalPoint} = photo
  return {
    _type: 'image',
    asset: {_type: 'reference', _ref: asset},
    alt: photo.alt,
    credit: photo.author,
    license: photo.license,
    licenseUrl: photo.licenseUrl,
    sourceUrl: photo.page,
    ...(focalPoint
      ? {
          hotspot: {
            _type: 'sanity.imageHotspot',
            ...focalPoint,
            width: within(focalPoint.x),
            height: within(focalPoint.y),
          },
          crop: {_type: 'sanity.imageCrop', top: 0, bottom: 0, left: 0, right: 0},
        }
      : {}),
  }
}

/**
 * #### With Photos
 * The documents as their files have them, each with the photograph `demo:photos` gave it, where the
 * dataset holds exactly that and nothing else. So an update can tell our own photograph from an
 * image someone chose, or a crop or a credit they changed, which should still stop it.
 */
export function withPhotos(
  photos: Photos,
  documents: readonly ImportDocument[],
  stored: readonly StoredDocument[],
  assets: readonly PhotoAsset[],
): ImportDocument[] {
  const uploads = new Map(
    assets.flatMap(({_id, source}) => (source?.name === SOURCE ? [[_id, source.id] as const] : [])),
  )
  const held = new Map(stored.map((document) => [document._id, document.image]))
  return documents.map((document) => {
    const photo = photos[slugOf(document)]
    const image = held.get(document._id) as {asset?: {_ref?: string}} | null | undefined
    const asset = image?.asset?._ref
    if (!photo || !asset || uploads.get(asset) !== photo.file) return document
    const ours = imageOf(photo, asset)
    return isDeepStrictEqual(image, ours) ? {...document, image: ours} : document
  })
}

/**
 * #### Wait For
 * How long to wait, in milliseconds, after Commons refuses a request: as long as its `Retry-After`
 * says, in seconds or as a date, or a minute if it doesn't say.
 */
export function waitFor(retryAfter: string | null, now: number): number {
  const seconds = Number(retryAfter ?? NaN)
  const until = Number.isNaN(seconds) ? Date.parse(retryAfter ?? '') - now : seconds * 1000
  return Number.isNaN(until) ? 60_000 : Math.max(GAP, until)
}

/** Commons asks for a client name. This one says nothing about who runs it. */
const CLIENT = 'demo-site/1.0'
const TRIES = 5

/** What a downloader needs from outside, so that a test can stand in for all three. */
export type Outside = {
  fetch: (url: string, init: {headers: Record<string, string>}) => Promise<Response>
  pause: (milliseconds: number) => Promise<unknown>
  now: () => number
  /** Told of each wait Commons asks for. */
  waiting?: (milliseconds: number) => void
}

/**
 * #### Downloader
 * Downloads photographs from Commons one at a time, {@link GAP} apart, waiting as long as it's
 * asked to. Call it for one photograph, and wait for it, before the next.
 */
export function downloader({fetch, pause, now, waiting}: Outside) {
  let last = -Infinity
  return async ({file, large}: Photo): Promise<Buffer> => {
    for (let tries = 0; tries < TRIES; tries++) {
      const early = last + GAP - now()
      if (early > 0) await pause(early)
      const response = await fetch(large.url, {headers: {'User-Agent': CLIENT}})
      last = now()
      if (response.status === 429 || response.status === 503) {
        const wait = waitFor(response.headers.get('retry-after'), last)
        waiting?.(wait)
        await pause(wait)
        continue
      }
      const type = response.headers.get('content-type') ?? 'nothing'
      if (!response.ok) throw new Error(`${file}: Commons answered ${response.status}`)
      if (!type.startsWith('image/')) throw new Error(`${file}: Commons sent ${type}, not an image`)
      return Buffer.from(await response.arrayBuffer())
    }
    throw new Error(`${file}: Commons is still busy`)
  }
}

/** Whether an upload is the size the list says, give or take Commons' rounding. */
export const sameSize = (
  listed: {width: number; height: number},
  uploaded: {width: number; height: number},
) => Math.abs(listed.width - uploaded.width) <= 1 && Math.abs(listed.height - uploaded.height) <= 1
