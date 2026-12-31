import {KINDS, type CatalogSettings, type Kind} from '../settings.ts'
import {byTopic, idsOf, type Article, type AutoTagRun, type ByTopic} from './library.ts'
import {ancestors, type Concept, type Vocabulary} from './vocabulary.ts'

/**
 * #### Catalog
 * Programs, courses and people, joined two ways that are kept apart everywhere: **by hand,** where
 * one lists another, and **by subject,** where tags from the one vocabulary meet.
 */

/** An item as the dataset has it. Tags are by field, always as a list. */
export type RawItem = {
  _id: string
  slug: string
  title: string
  shortDescription?: string | null
  text?: string | null
  tags?: Record<string, (string | null)[] | null> | null
  links?: (string | null)[] | null
  facts?: Record<string, string | number | null> | null
}

/** A subject on an item, and which of its fields it's in. */
export type Tag = {
  concept: Concept
  field: string
  label: string
  /** The tag as a sentence about the item: "Expert in Hydrology". */
  says: string
}

/** An item has everything an article has, so search and the topic counts take either. */
export type Item = Article & {
  kind: Kind
  tags: Tag[]
  facts: Readonly<Record<string, string>>
  /** The items it lists by hand: a program's courses, a course's instructors. */
  lists: Item[]
  /** The items that list it. */
  listedBy: Item[]
}

export type Catalog = {
  vocabulary: Vocabulary
  /** Every item, by kind and then by title. */
  articles: Item[]
  find: (kind: Kind, slug: string) => Item | undefined
  /** Whether a subject is a research method, or the one above them all. */
  isMethod: (concept: Concept) => boolean
} & ByTopic<Item>

/** A course by its code, as a printed catalog has it, and everything else by name. */
const inOrder = (a: Item, b: Item) =>
  KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.title.localeCompare(b.title, 'en')

/**
 * #### Build Catalog
 *
 * @param tagsOf - an item's tags by field, where they aren't its own: AutoTag's
 */
export function buildCatalog(
  vocabulary: Vocabulary,
  raw: Readonly<Record<Kind, readonly RawItem[]>>,
  settings: Pick<CatalogSettings, 'kinds' | 'methods'>,
  tagsOf: (kind: Kind, item: RawItem) => RawItem['tags'] = (_, {tags}) => tags,
): Catalog {
  const byId = new Map<string, Item>()
  const listed: [Item, readonly (string | null)[]][] = []
  for (const kind of KINDS) {
    const {tags: fields, hasPrimary} = settings.kinds[kind]
    for (const one of raw[kind]) {
      if (!one.slug || !one.title) continue
      const given = tagsOf(kind, one)
      const tags = fields.flatMap(({field, label, says}) =>
        (given?.[field] ?? []).flatMap((id): Tag[] => {
          const concept = id ? vocabulary.byId.get(id) : undefined
          return concept
            ? [{concept, field, label, says: says.replace('{subject}', concept.label)}]
            : []
        }),
      )
      const facts = Object.fromEntries(
        Object.entries(one.facts ?? {}).flatMap(([name, value]) =>
          value === null || value === '' ? [] : [[name, String(value)]],
        ),
      )
      const item: Item = {
        id: one._id,
        kind,
        slug: one.slug,
        title: one.title,
        description: one.shortDescription ?? '',
        // A code, a role or a department is searched for like any other words on the page.
        text: [one.text ?? '', ...Object.values(facts)].join('\n'),
        tags,
        topics: [...new Set(tags.map(({concept}) => concept))],
        primary: hasPrimary
          ? tags.find(({field}) => field === fields[0].field)?.concept
          : undefined,
        facts,
        audience: [],
        sources: [],
        lists: [],
        listedBy: [],
      }
      byId.set(item.id, item)
      listed.push([item, one.links ?? []])
    }
  }
  for (const [item, ids] of listed)
    for (const id of ids) {
      const other = id ? byId.get(id) : undefined
      if (!other || other === item || item.lists.includes(other)) continue
      item.lists.push(other)
      other.listedBy.push(item)
    }

  const articles = [...byId.values()].sort(inOrder)
  for (const item of articles) item.listedBy.sort(inOrder)
  const bySlug = new Map(articles.map((item) => [`${item.kind}/${item.slug}`, item]))
  const methods = vocabulary.concepts.find(({conceptId}) => conceptId === settings.methods)
  return {
    vocabulary,
    articles,
    find: (kind, slug) => bySlug.get(`${kind}/${slug}`),
    isMethod: (concept) =>
      methods !== undefined && (concept === methods || ancestors(concept).has(methods)),
    ...byTopic(articles),
  }
}

/** #### AutoTag's Item Tags: what its saved run gave an item, by field. */
export const autoTagItemTags =
  (run: AutoTagRun, vocabulary: Vocabulary, {kinds}: Pick<CatalogSettings, 'kinds'>) =>
  (kind: Kind, {slug}: {slug: string}): Record<string, string[]> => {
    const {type, tags} = kinds[kind]
    const given = run.documents[`${type}/${slug}`]?.given
    return Object.fromEntries(tags.map(({field}) => [field, idsOf(vocabulary, given?.[field])]))
  }

export type TagComparison = {kept: Tag[]; added: Tag[]; removed: Tag[]}

/**
 * #### Compare Item Tags
 * What the review kept of AutoTag's tags, added and removed, field by field. A subject moved from
 * one field to another was removed from the one and added to the other.
 */
export function compareItemTags(reviewed: readonly Tag[], given: readonly Tag[]): TagComparison {
  const isIn = (list: readonly Tag[]) => (tag: Tag) =>
    list.some(({concept, field}) => concept === tag.concept && field === tag.field)
  return {
    kept: given.filter(isIn(reviewed)),
    added: reviewed.filter((tag) => !isIn(given)(tag)),
    removed: given.filter((tag) => !isIn(reviewed)(tag)),
  }
}

export const ofKind = (items: readonly Item[], kind: Kind) =>
  items.filter((item) => item.kind === kind)

/** #### Neighbors: the items joined to one by hand, whichever of the two lists the other. */
export const neighbors = (item: Item): Item[] => [...new Set([...item.lists, ...item.listedBy])]

export type HandLink = {
  /** The item between them, when neither lists the other. */
  through?: Item
}

/**
 * #### Hand Link
 * Whether two items are joined by hand: one lists the other, or one item is between them, as when
 * a person teaches a course that a program lists. Only with neither is it fair to say that
 * subjects alone connect them.
 */
export function handLink(a: Item, b: Item): HandLink | null {
  const near = neighbors(a)
  if (near.includes(b)) return {}
  const far = new Set(neighbors(b))
  const through = near.find((item) => far.has(item))
  return through ? {through} : null
}
