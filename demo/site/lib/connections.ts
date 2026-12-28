import {KINDS, type Kind} from '../settings.ts'
import {handLink, neighbors, ofKind, type Catalog, type Item, type Tag} from './catalog.ts'
import {linkTopics, rarity, type TopicLink} from './related.ts'
import {ancestors, type Concept} from './vocabulary.ts'
import {count, listed} from './words-for.ts'

/**
 * #### Connections
 * What subjects connect that nobody linked by hand, and a small map of it around one subject or
 * item. Plain functions: the map is chosen here, and only drawn on the page.
 */

/** An item reached through tags alone, and the strongest pair of tags that reaches it. */
export type Joined = {
  item: Item
  /** The tag on the item it starts from. */
  mine: Tag
  /** The tag on the other. */
  theirs: Tag
  /** Other subjects they share. */
  also: Concept[]
  kind: Exclude<TopicLink['kind'], 'siblings'>
  score: number
}

/** The same subject says most. One step up, down or across says less. */
const STRENGTH = {shared: 3, broader: 2, related: 2} as const

/**
 * #### Joined By Subject
 * The items that only subjects connect to one, the closest first. Anything also linked by hand,
 * directly or through one item between them, is left out: see `handLink`.
 *
 * Rarer subjects count for more. A shared research method comes after any link between subjects,
 * since a survey of voters and one of soils have little in common.
 */
export function joinedBySubject(catalog: Catalog, item: Item): Joined[] {
  return catalog.articles
    .flatMap((other): Joined[] => {
      if (other === item || handLink(item, other)) return []
      const pairs = item.tags
        .flatMap((mine) =>
          other.tags.flatMap((theirs) => {
            const link = linkTopics(catalog, mine.concept, theirs.concept)
            if (!link || link.kind === 'siblings') return []
            const score =
              STRENGTH[link.kind] +
              rarity(catalog, link.through) +
              (mine.concept === item.primary ? 0.25 : 0) +
              (theirs.concept === other.primary ? 0.25 : 0) -
              (catalog.isMethod(link.through) ? 2 : 0)
            return [{mine, theirs, kind: link.kind, score}]
          }),
        )
        .sort((a, b) => b.score - a.score)
      if (pairs.length === 0) return []
      // What they share is what's said, even where neighboring subjects bring them closer.
      const shared = pairs.filter(({kind}) => kind === 'shared')
      const said = shared[0] ?? pairs[0]
      const also = [...new Set(shared.map(({mine}) => mine.concept))].filter(
        (concept) => concept !== said.mine.concept,
      )
      return [{item: other, ...said, also, score: pairs[0].score + 0.3 * also.length}]
    })
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title, 'en'))
}

/** #### Joined Reason: why subjects connect the two, in plain words. */
export function joinedReason({mine, theirs, kind, also}: Omit<Joined, 'item' | 'score'>): string {
  if (kind === 'shared')
    return `${theirs.says} too${also.length > 0 ? `. Shares ${listed(also.map(({label}) => label))} as well` : ''}`
  if (kind === 'related') return `${theirs.says}, related to ${mine.concept.label}`
  return ancestors(theirs.concept).has(mine.concept)
    ? `${theirs.says}, narrower than ${mine.concept.label}`
    : `${theirs.says}, broader than ${mine.concept.label}`
}

/** #### Hand Reason: what a link made by hand says of an item, naming the other one. */
export function handReason(item: Item, other: Item): string {
  if (item.kind === 'person') return `Teaches ${other.title}`
  if (item.kind === 'program') return `Lists ${other.title}`
  return other.kind === 'person' ? `Taught by ${other.title}` : `Listed by ${other.title}`
}

export type MapNode = {
  /** `<kind>/<slug>`, the end of its map's address too. */
  id: string
  kind: Kind | 'subject'
  slug: string
  label: string
  /** What tells it apart: a course's code, a person's department, a program's degree. */
  detail: string
  item?: Item
  concept?: Concept
  /** On a map around a subject, whether nothing made by hand joins it to anything else there. */
  alone?: boolean
}

export type MapLink = {
  from: string
  to: string
  /** Made by hand, made by a tag, or part of the vocabulary. */
  kind: 'hand' | 'tag' | 'vocabulary'
  /** Why it's there. **Never empty.** */
  reason: string
  /** For a link made by a tag, the subject the item is tagged with. */
  tag?: Concept
}

export type MapGroup = {
  key: 'hand' | 'subjects' | 'joined' | 'near' | Kind
  title: string
  nodes: MapNode[]
  /** How many more there are, that the map leaves out. */
  more: number
}

export type ConnectionsMap = {
  /** Around an item: by hand on one side, by subject on the other. Around a subject: by kind. */
  around: 'item' | 'subject'
  focus: MapNode
  groups: MapGroup[]
  links: MapLink[]
  /** The map's point in a sentence or two. */
  claim: string
}

/** The most things a map holds, the one in the middle included. */
export const MAP_LIMIT = 12

export const itemDetail = ({kind, facts}: Item): string =>
  (kind === 'course' ? facts.code : kind === 'person' ? facts.department : facts.degree) ?? ''

const itemNode = (item: Item): MapNode => ({
  id: `${item.kind}/${item.slug}`,
  kind: item.kind,
  slug: item.slug,
  label: item.title,
  detail: itemDetail(item),
  item,
})

const subjectNode = (concept: Concept, detail = ''): MapNode => ({
  id: `subject/${concept.slug}`,
  kind: 'subject',
  slug: concept.slug,
  label: concept.label,
  detail,
  concept,
})

/** Takes the best one left, again and again, scoring each against what's already taken. */
function choose<One>(
  from: readonly One[],
  limit: number,
  score: (one: One, taken: readonly One[]) => number | null,
): One[] {
  const left = [...from]
  const taken: One[] = []
  while (taken.length < limit) {
    let best = -1
    let bestScore = -Infinity
    left.forEach((one, index) => {
      const value = score(one, taken)
      if (value !== null && value > bestScore) [best, bestScore] = [index, value]
    })
    if (best < 0) break
    taken.push(...left.splice(best, 1))
  }
  return taken
}

const sameDepartment = (a: Item, b: Item) =>
  a.facts.department !== undefined && a.facts.department === b.facts.department

/** Subjects shown around an item, at most. */
const SUBJECTS = 4
/** Items joined by subject that a map makes room for, before giving what's left to either side. */
const JOINED = 4

/**
 * #### Map Around Item
 * On one side what's linked to it by hand. On the other its subjects, and through each the items
 * nobody linked it to. Those are picked to differ: another subject, another kind of thing and
 * another department each count, so the map shows how far the vocabulary reaches.
 */
export function mapAroundItem(catalog: Catalog, item: Item): ConnectionsMap {
  const byHand = neighbors(item)
  const joined = joinedBySubject(catalog, item)
  const tagOf = (concept: Concept) => item.tags.find((tag) => tag.concept === concept)

  const room = MAP_LIMIT - 1
  const subjectRoom = Math.min(SUBJECTS, item.topics.length)
  const sharing = joined.filter(({kind}) => kind === 'shared').length
  // One step away in the vocabulary is a weaker point, made only where too few share a subject.
  const worthShowing = Math.max(sharing, Math.min(JOINED, joined.length))
  const handRoom = Math.min(byHand.length, room - subjectRoom - Math.min(JOINED, joined.length))
  const joinedRoom = Math.min(worthShowing, room - subjectRoom - handRoom)
  const picked = choose(joined, joinedRoom, (one, taken) => {
    if (one.kind !== 'shared' && taken.filter(({kind}) => kind === 'shared').length < sharing)
      return null
    const through = new Set(taken.map(({mine}) => mine.concept))
    if (!through.has(one.mine.concept) && through.size >= SUBJECTS) return null
    const same = (test: (other: Joined) => boolean) => taken.filter(test).length
    return (
      one.score -
      // Enough that each subject leads somewhere before any leads twice.
      2.2 * same(({mine}) => mine.concept === one.mine.concept) -
      0.4 * same(({item: other}) => other.kind === one.item.kind) -
      (sameDepartment(item, one.item) ? 0.8 : 0) -
      0.4 * same(({item: other}) => sameDepartment(other, one.item))
    )
  })
  // Subjects that lead somewhere come first, if there isn't room for them all.
  const leading = new Set(picked.map(({mine}) => mine.concept))
  const kept = new Set(
    [...item.topics]
      .sort((a, b) => Number(leading.has(b)) - Number(leading.has(a)))
      .slice(0, SUBJECTS),
  )
  const subjects = item.topics.filter((concept) => kept.has(concept))
  picked.sort(
    (a, b) =>
      subjects.indexOf(a.mine.concept) - subjects.indexOf(b.mine.concept) || b.score - a.score,
  )

  const focus = itemNode(item)
  const hand = byHand.slice(0, handRoom)
  const links: MapLink[] = [
    ...hand.map((other): MapLink => ({
      from: focus.id,
      to: itemNode(other).id,
      kind: 'hand',
      reason: handReason(other, item),
    })),
    ...subjects.map((concept): MapLink => ({
      from: focus.id,
      to: subjectNode(concept).id,
      kind: 'tag',
      reason: `${tagOf(concept)?.label ?? 'Subject'} of ${item.title}`,
      tag: concept,
    })),
    ...picked.map((one): MapLink => ({
      from: subjectNode(one.mine.concept).id,
      to: itemNode(one.item).id,
      kind: 'tag',
      reason: joinedReason(one),
      tag: one.theirs.concept,
    })),
  ]
  return {
    around: 'item',
    focus,
    groups: [
      {
        key: 'hand',
        title: 'Linked by hand',
        nodes: hand.map(itemNode),
        more: byHand.length - hand.length,
      },
      {
        key: 'subjects',
        title: subjects.length === 1 ? 'Subject' : 'Subjects',
        nodes: subjects.map((concept) => subjectNode(concept, tagOf(concept)?.label)),
        more: item.topics.length - subjects.length,
      },
      {
        key: 'joined',
        title: 'Joined by subject alone',
        nodes: picked.map(({item: other}) => itemNode(other)),
        more: joined.length - picked.length,
      },
    ],
    links,
    claim: claimForItem(catalog, item, picked),
  }
}

function claimForItem(catalog: Catalog, item: Item, picked: readonly Joined[]): string {
  if (item.topics.length === 0)
    return `${item.title} has no subjects, so only links made by hand lead anywhere from it.`
  // One whose name gives the subject away makes no point, and neither does a close colleague. A
  // shared method makes a weaker one than a shared subject.
  // Then the shortest name, which makes it fastest.
  const givesAway = ({item: other, mine}: Joined) => other.title.includes(mine.concept.label)
  const [best] = picked
    .filter(({kind}) => kind === 'shared')
    .sort(
      (a, b) =>
        Number(givesAway(a)) - Number(givesAway(b)) ||
        Number(catalog.isMethod(a.mine.concept)) - Number(catalog.isMethod(b.mine.concept)) ||
        Number(sameDepartment(item, a.item)) - Number(sameDepartment(item, b.item)) ||
        a.item.title.length - b.item.title.length,
    )
  if (best) {
    const {label} = best.mine.concept
    const isName = givesAway(best) || item.title.includes(label)
    return `Nobody linked ${item.title} to ${best.item.title}. ${isName ? `The subject ${label}` : label} did.`
  }
  const [near] = picked
  if (near)
    return `Nobody linked ${item.title} to ${near.item.title}. Two neighboring subjects did: ${near.mine.concept.label} and ${near.theirs.concept.label}.`
  return `Everything that shares a subject with ${item.title} is already linked to it by hand.`
}

/** Subjects shown around a subject, at most: fewer where the things tagged with it need the room. */
const nearRoom = (tagged: number) => (tagged > MAP_LIMIT - 4 ? 2 : 3)
/** Things of one kind, at most. */
const OF_A_KIND = 4

/**
 * #### Map Around Subject
 * What's tagged with it, by kind, with the links made by hand between them. So it shows both
 * what already hangs together and what only the subject holds.
 */
export function mapAroundSubject(catalog: Catalog, concept: Concept): ConnectionsMap {
  const size = (one: Concept) => catalog.within(one).length
  const largest = (list: Concept[]) => [...list].sort((a, b) => size(b) - size(a))
  const steps = [
    ...concept.broader.map((one) => ({one, step: 'broader' as const})),
    ...largest(concept.related).map((one) => ({one, step: 'related' as const})),
    ...largest(concept.narrower).map((one) => ({one, step: 'narrower' as const})),
  ]
  // One of each step first, then the rest, so that no step crowds out the others.
  const firsts = steps.filter(({step}, at) => steps.findIndex((s) => s.step === step) === at)
  const near = [...firsts, ...steps.filter((step) => !firsts.includes(step))].slice(
    0,
    nearRoom(size(concept)),
  )
  near.sort((a, b) => steps.indexOf(a) - steps.indexOf(b))

  const all = catalog.within(concept)
  const tagFor = (item: Item): Tag =>
    item.tags.find((tag) => tag.concept === concept) ??
    item.tags.find((tag) => ancestors(tag.concept).has(concept))!
  const method = catalog.isMethod(concept)
  const picked = choose(all, MAP_LIMIT - 1 - near.length, (item, taken) => {
    const same = ofKind(taken, item.kind).length
    if (same >= OF_A_KIND) return null
    const tag = tagFor(item)
    return (
      (tag.concept === concept ? 2 : 0) +
      (item.primary === tag.concept ? 0.5 : 0) +
      (method && item.kind === 'person' ? 1 : 0) -
      0.75 * same -
      0.6 *
        taken.filter((other) => tagFor(other).concept === tag.concept).length *
        Number(tag.concept !== concept) -
      0.6 * taken.filter((other) => sameDepartment(other, item)).length +
      0.3 * Number(taken.some((other) => neighbors(other).includes(item)))
    )
  })

  const focus = subjectNode(concept)
  const kinds = method ? ([...KINDS].reverse() as Kind[]) : KINDS
  const title = {program: 'Programs', course: 'Courses', person: 'People'} as const
  let before: Item[] = []
  const groups = kinds.map((kind): MapGroup => {
    // Beside whatever it's linked to in the column before, so that lines cross as little as can be.
    const beside = (item: Item) => {
      const rows = neighbors(item).flatMap((other) => {
        const row = before.indexOf(other)
        return row < 0 ? [] : [row]
      })
      return rows.length > 0 ? rows.reduce((sum, row) => sum + row, 0) / rows.length : Infinity
    }
    const row = new Map(ofKind(picked, kind).map((item) => [item, beside(item)]))
    const mine = [...row.keys()].sort((a, b) =>
      row.get(a) === row.get(b) ? 0 : row.get(a)! - row.get(b)!,
    )
    before = mine
    return {
      key: kind,
      title: title[kind],
      nodes: mine.map((item) => ({
        ...itemNode(item),
        alone: !neighbors(item).some((other) => picked.includes(other)),
      })),
      more: ofKind(all, kind).length - mine.length,
    }
  })
  const links: MapLink[] = [
    ...near.map(({one, step}): MapLink => ({
      from: focus.id,
      to: subjectNode(one).id,
      kind: 'vocabulary',
      reason:
        step === 'related'
          ? `Related to ${concept.label}`
          : `${one.label} is ${step} than ${concept.label}`,
    })),
    ...picked.map((item): MapLink => {
      const tag = tagFor(item)
      return {
        from: focus.id,
        to: itemNode(item).id,
        kind: 'tag',
        reason: tag.concept === concept ? tag.says : `${tag.says}, narrower than ${concept.label}`,
        tag: tag.concept,
      }
    }),
    ...picked.flatMap((item) =>
      item.lists
        .filter((other) => picked.includes(other))
        .map((other): MapLink => ({
          from: itemNode(item).id,
          to: itemNode(other).id,
          kind: 'hand',
          reason: handReason(other, item),
        })),
    ),
  ]
  return {
    around: 'subject',
    focus,
    groups: [
      {
        key: 'near',
        title: 'Nearby subjects',
        nodes: near.map(({one, step}) => subjectNode(one, step[0].toUpperCase() + step.slice(1))),
        more: steps.length - near.length,
      },
      ...groups,
    ],
    links,
    claim: claimForSubject(catalog, concept, all, picked),
  }
}

/** Whether some program lists courses that both people teach. */
const shareProgram = (one: Item, other: Item) => {
  const programs = (person: Item) => person.listedBy.flatMap(({listedBy}) => listedBy)
  return programs(one).some((program) => programs(other).includes(program))
}

function claimForSubject(
  catalog: Catalog,
  concept: Concept,
  all: readonly Item[],
  picked: readonly Item[],
): string {
  const people = ofKind(picked, 'person').filter(({topics}) => topics.includes(concept))
  for (const one of people)
    for (const other of people)
      if (
        one !== other &&
        !sameDepartment(one, other) &&
        !handLink(one, other) &&
        !shareProgram(one, other)
      )
        return `${one.title} and ${other.title} are in different departments, and no course or program joins them. ${catalog.isMethod(concept) ? `Both use ${concept.label.toLowerCase()}` : `${concept.label} does`}.`
  if (all.length === 0) return `Nothing is tagged ${concept.label} yet.`
  const departments = new Set(ofKind(all, 'person').flatMap(({facts}) => facts.department ?? []))
  const counts = KINDS.flatMap((kind) => {
    const n = ofKind(all, kind).length
    return n > 0 ? [count(n, kind, kind === 'person' ? 'people' : `${kind}s`)] : []
  })
  const from = departments.size > 1 ? `, from ${departments.size} departments` : ''
  return `${concept.label} holds together ${listed(counts)}${from}.`
}
