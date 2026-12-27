import type {SiteSettings} from '../settings.ts'
import {autoTagTags, buildLibrary, type Library} from './library.ts'
import {readAutoTagRun, readLibrary, type ReadOptions} from './source.ts'
import {buildVocabulary} from './vocabulary.ts'

/** Both sets of tags on the same articles and topics, so they can be compared. */
export type Libraries = {reviewed: Library; autotag: Library}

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
