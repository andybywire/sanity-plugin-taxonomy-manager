import type {CatalogSettings, ShopSettings, SiteSettings, TravelSettings} from '../settings.ts'
import {autoTagItemTags, buildCatalog, type Catalog} from './catalog.ts'
import {autoTagTags, buildLibrary, type Library} from './library.ts'
import {autoTagShopTags, buildShop, buildVocabularies, type Shop} from './shop.ts'
import {
  readAutoTagRun,
  readCatalog,
  readLibrary,
  readPhotographs,
  readShop,
  readTravel,
  type ReadOptions,
} from './source.ts'
import * as travels from './travel.ts'
import {buildVocabulary} from './vocabulary.ts'

/** Both sets of tags on the same content and vocabulary, so they can be compared. */
export type Both<Content> = {reviewed: Content; autotag: Content}
export type Libraries = Both<Library>
export type Catalogs = Both<Catalog>
export type Shops = Both<Shop>
export type Travels = Both<travels.Travel>

/** #### Open Libraries: read everything, and link it up once for each set of tags. */
export async function openLibraries(
  settings: SiteSettings,
  options: ReadOptions = {},
): Promise<Libraries> {
  const [source, run] = await Promise.all([
    readLibrary(settings, options),
    readAutoTagRun(settings),
  ])
  const vocabulary = buildVocabulary(source.scheme, source.concepts, settings.conceptPrefix)
  return {
    reviewed: buildLibrary(vocabulary, source.articles),
    autotag: buildLibrary(
      vocabulary,
      source.articles,
      autoTagTags(run, vocabulary, settings.article),
    ),
  }
}

/** #### Open Catalogs: the same, for a catalog. */
export async function openCatalogs(
  settings: CatalogSettings,
  options: ReadOptions = {},
): Promise<Catalogs> {
  const [source, run] = await Promise.all([
    readCatalog(settings, options),
    readAutoTagRun(settings),
  ])
  const vocabulary = buildVocabulary(source.scheme, source.concepts, settings.conceptPrefix)
  return {
    reviewed: buildCatalog(vocabulary, source.items, settings),
    autotag: buildCatalog(
      vocabulary,
      source.items,
      settings,
      autoTagItemTags(run, vocabulary, settings),
    ),
  }
}

/** #### Open Shops: the same, for a shop. */
export async function openShops(settings: ShopSettings, options: ReadOptions = {}): Promise<Shops> {
  const [raw, run] = await Promise.all([readShop(settings, options), readAutoTagRun(settings)])
  const vocabularies = buildVocabularies(raw, settings)
  return {
    reviewed: buildShop(raw, vocabularies),
    autotag: buildShop(raw, vocabularies, autoTagShopTags(run, raw, settings)),
  }
}

/** #### Open Travels: the same, for the travel guides, with their photographs. */
export async function openTravels(
  settings: TravelSettings,
  options: ReadOptions = {},
): Promise<Travels> {
  const [raw, run, photographs] = await Promise.all([
    readTravel(settings, options),
    readAutoTagRun(settings),
    readPhotographs(settings),
  ])
  const known = travels.buildVocabularies(raw, settings)
  return {
    reviewed: travels.buildTravel(raw, known, photographs),
    autotag: travels.buildTravel(
      raw,
      known,
      photographs,
      travels.autoTagTravelTags(run, known, settings),
    ),
  }
}
