import type {Library} from '../lib/library.ts'
import {openLibraries} from '../lib/open.ts'
import {readBody} from '../lib/source.ts'
import type {View} from '../lib/view.ts'
import {sites} from '../settings.ts'
import {keptFresh, readOptions} from './site.ts'

export {getEditing} from './site.ts'

/** The library this site shows. */
export const settings = sites.health

export const getBothLibraries = keptFresh((options) => openLibraries(settings, options))

/** #### Get Library: the articles and topics, with whichever tags the view asks for. */
export const getLibrary = async (view: View): Promise<Library> =>
  (await getBothLibraries())[view.tags]

export const getBody = async (slug: string) =>
  readBody(settings.article.type, slug, await readOptions())
