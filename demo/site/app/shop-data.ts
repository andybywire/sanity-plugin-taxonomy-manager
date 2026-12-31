import {openShops} from '../lib/open.ts'
import type {Shop} from '../lib/shop.ts'
import type {View} from '../lib/view.ts'
import {sites} from '../settings.ts'
import {keptFresh} from './site.ts'

export {getEditing} from './site.ts'

/** The shop this site shows. */
export const settings = sites.shop

export const getBothShops = keptFresh((options) => openShops(settings, options))

/** #### Get Shop: everything in it, with whichever tags the view asks for. */
export const getShop = async (view: View): Promise<Shop> => (await getBothShops())[view.tags]
