import type {CatalogSettings, SiteSettings} from '../settings.ts'
import {autoTagItemTags, buildCatalog, type Catalog} from './catalog.ts'
import {autoTagTags, buildLibrary, type Library} from './library.ts'
import {readAutoTagRun, readCatalog, readLibrary, type ReadOptions} from './source.ts'
import {buildVocabulary} from './vocabulary.ts'

/** Both sets of tags on the same content and vocabulary, so they can be compared. */
export type Both<Content> = {reviewed: Content; autotag: Content}
export type Libraries = Both<Library>
export type Catalogs = Both<Catalog>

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
