import type {Museum} from '../lib/museum.ts'
import {openMuseums} from '../lib/open.ts'
import {readBody} from '../lib/source.ts'
import type {View} from '../lib/view.ts'
import {sites} from '../settings.ts'
import {keptFresh, readOptions} from './site.ts'

export {getEditing} from './site.ts'

/** The museum this site shows. */
export const settings = sites.museum

export const getBothMuseums = keptFresh((options) => openMuseums(settings, options))

/** #### Get Museum: everything in it, with whichever themes the view asks for. */
export const getMuseum = async (view: View): Promise<Museum> => (await getBothMuseums())[view.tags]

/** #### Get Body: one work's or exhibition's text, with its formatting. */
export const getBody = async (type: 'work' | 'exhibition', slug: string): Promise<unknown[]> =>
  (await readBody(settings.types[type], slug, await readOptions())) ?? []
