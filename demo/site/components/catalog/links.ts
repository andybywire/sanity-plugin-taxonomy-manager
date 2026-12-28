import {settings} from '../../app/catalog-data.ts'
import type {Item} from '../../lib/catalog.ts'
import type {MapNode} from '../../lib/connections.ts'
import type {Concept} from '../../lib/vocabulary.ts'

export const itemPath = ({kind, slug}: Pick<Item, 'kind' | 'slug'>) =>
  `${settings.kinds[kind].path}/${slug}`
export const subjectPath = ({slug}: Pick<Concept, 'slug'>) => `${settings.paths.concept}/${slug}`

/** The map around a subject or an item. */
export const mapPath = ({kind, slug}: Pick<MapNode, 'kind' | 'slug'>) =>
  `/connections/${kind}/${slug}`
/** The page a place on the map stands for. */
export const nodePath = ({kind, slug}: Pick<MapNode, 'kind' | 'slug'>) =>
  kind === 'subject' ? subjectPath({slug}) : itemPath({kind, slug})
