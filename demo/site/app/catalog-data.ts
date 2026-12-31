import type {Catalog, Item} from '../lib/catalog.ts'
import {openCatalogs} from '../lib/open.ts'
import {readBody} from '../lib/source.ts'
import type {View} from '../lib/view.ts'
import {sites} from '../settings.ts'
import {keptFresh, readOptions} from './site.ts'

export {getEditing} from './site.ts'

/** The catalog this site shows. */
export const settings = sites.university

export const getBothCatalogs = keptFresh((options) => openCatalogs(settings, options))

/** #### Get Catalog: every item and subject, with whichever tags the view asks for. */
export const getCatalog = async (view: View): Promise<Catalog> =>
  (await getBothCatalogs())[view.tags]

export const getBody = async ({kind, slug}: Item) =>
  readBody(settings.kinds[kind].type, slug, await readOptions())
