import {openTravels} from '../lib/open.ts'
import {readBody} from '../lib/source.ts'
import type {Travel} from '../lib/travel.ts'
import type {View} from '../lib/view.ts'
import {sites} from '../settings.ts'
import {keptFresh, readOptions} from './site.ts'

export {getEditing} from './site.ts'

/** The travel guides this site shows. */
export const settings = sites.travel

export const getBothTravels = keptFresh((options) => openTravels(settings, options))

/** #### Get Travel: everything in it, with whichever tags the view asks for. */
export const getTravel = async (view: View): Promise<Travel> => (await getBothTravels())[view.tags]

/** #### Get Body: one guide's or story's text, with its formatting. */
export const getBody = async (type: 'guide' | 'story', slug: string): Promise<unknown[]> =>
  (await readBody(settings.types[type], slug, await readOptions())) ?? []
