import {draftMode} from 'next/headers'
import {cache} from 'react'

import type {Library} from '../lib/library.ts'
import {openLibraries, type Libraries} from '../lib/open.ts'
import {readBody, type ReadOptions} from '../lib/source.ts'
import type {View} from '../lib/view.ts'
import {sites} from '../settings.ts'

/** The package this site shows. */
export const settings = sites[process.env.DEMO_PACKAGE ?? 'health']

const token = process.env.SANITY_API_READ_TOKEN || undefined

/** What this request may read: drafts in Presentation, when there's a token to read them with. */
const readOptions = cache(async (): Promise<ReadOptions> => {
  const {isEnabled} = await draftMode()
  return isEnabled && token ? {perspective: 'drafts', token} : {}
})

/** Published content is read again after this long, so a page follows the dataset. */
const FRESH_FOR = 5_000
let published: {at: number; libraries: Promise<Libraries>} | undefined

const getLibraries = cache(async (): Promise<Libraries> => {
  const options = await readOptions()
  const {isEnabled} = await draftMode()
  // In Presentation an editor is waiting to see a change, so nothing is kept.
  if (isEnabled) return openLibraries(settings, options)
  if (!published || Date.now() - published.at > FRESH_FOR) {
    const libraries = openLibraries(settings)
    published = {at: Date.now(), libraries}
    libraries.catch(() => (published = undefined))
  }
  return published.libraries
})

/** #### Get Library: the articles and topics, with whichever tags the view asks for. */
export const getLibrary = async (view: View): Promise<Library> => (await getLibraries())[view.tags]

export const getBothLibraries = getLibraries

export const getBody = async (slug: string) => readBody(settings, slug, await readOptions())

/** Whether the page is open in Presentation, and whether it can show drafts there. */
export const getEditing = cache(async () => {
  const {isEnabled} = await draftMode()
  return {on: isEnabled, drafts: isEnabled && token !== undefined}
})
