import {draftMode} from 'next/headers'
import {cache} from 'react'

import type {ReadOptions} from '../lib/source.ts'
import {sites} from '../settings.ts'

/** The package this server shows. */
export const site = sites[(process.env.DEMO_PACKAGE ?? 'health') as keyof typeof sites]

const token = process.env.SANITY_API_READ_TOKEN || undefined

/** What this request may read: drafts in Presentation, when there's a token to read them with. */
export const readOptions = cache(async (): Promise<ReadOptions> => {
  const {isEnabled} = await draftMode()
  return isEnabled && token ? {perspective: 'drafts', token} : {}
})

/** Whether the page is open in Presentation, and whether it can show drafts there. */
export const getEditing = cache(async () => {
  const {isEnabled} = await draftMode()
  return {on: isEnabled, drafts: isEnabled && token !== undefined}
})

/** Published content is read again after this long, so a page follows the dataset. */
const FRESH_FOR = 5_000

/** #### Kept Fresh: everything a site shows, read at most once in a few seconds. */
export function keptFresh<Content>(
  open: (options: ReadOptions) => Promise<Content>,
): () => Promise<Content> {
  let published: {at: number; content: Promise<Content>} | undefined
  return cache(async () => {
    const options = await readOptions()
    const {isEnabled} = await draftMode()
    // In Presentation an editor is waiting to see a change, so nothing is kept.
    if (isEnabled) return open(options)
    if (!published || Date.now() - published.at > FRESH_FOR) {
      const content = open({})
      published = {at: Date.now(), content}
      content.catch(() => (published = undefined))
    }
    return published.content
  })
}
