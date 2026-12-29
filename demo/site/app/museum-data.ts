import type {Museum} from '../lib/museum.ts'
import {openMuseums, type Museums} from '../lib/open.ts'
import {readBody, readMuseumStamp} from '../lib/source.ts'
import type {View} from '../lib/view.ts'
import {sites} from '../settings.ts'
import {keptFresh, readOptions} from './site.ts'

export {getEditing} from './site.ts'

/** The museum this site shows. */
export const settings = sites.museum

/** What was read last, and what the dataset said of itself then. */
let known: {stamp: string; museums: Museums} | undefined

/** Read whole only when something has changed, since it's a thousand works with their records. */
export const getBothMuseums = keptFresh(async (options) => {
  if (options.token) return openMuseums(settings, options)
  const stamp = await readMuseumStamp(settings)
  if (!known || !stamp || known.stamp !== stamp)
    known = {stamp, museums: await openMuseums(settings, options)}
  return known.museums
})

/** #### Get Museum: everything in it, with whichever themes the view asks for. */
export const getMuseum = async (view: View): Promise<Museum> => (await getBothMuseums())[view.tags]

/** #### Get Body: one work's or exhibition's text, with its formatting. */
export const getBody = async (type: 'work' | 'exhibition', slug: string): Promise<unknown[]> =>
  (await readBody(settings.types[type], slug, await readOptions())) ?? []
