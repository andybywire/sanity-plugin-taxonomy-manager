import {listed} from './words-for.ts'

/**
 * #### Makers
 * Who made a work, in the words of its museum's record. **A qualifier is never dropped:** "after
 * Raphael" isn't by Raphael. Nor is a role: a factory made a thing, and a publisher didn't.
 */
export type Maker = {
  name: string
  /** Where they were from, and when they lived: "French, 1841–1919". */
  details: string
  role: string
  qualifier: string
}

/** Roles that a name alone can stand for. A record with no role is one. */
const ARTISTS = new Set([
  '',
  'artist',
  'sculptor',
  'painter',
  'photographer',
  'cabinetmaker',
  'enamelist',
  'goldsmith',
  'calligrapher',
])
const DESIGNERS = new Set(['designer', 'designed by'])
const MAKERS = new Set([
  'maker',
  'made by',
  'manufacturer',
  'manufactured by',
  'fabricated by',
  'woven by',
  'woven in the workshop of',
])

/** How a qualifier reads before a name. The rest read as they are: "attributed to". */
const BEFORE: Readonly<Record<string, string>> = {
  'style of': 'in the style of',
  'manner of': 'in the manner of',
  'tradition of': 'in the tradition of',
}
const before = (qualifier: string) => BEFORE[qualifier] ?? qualifier
const JOINS = new Set(['and', 'or'])
/** What a role is, where it isn't a word for a person. */
const BY: Readonly<Record<string, string>> = {printer: 'printed by', publisher: 'published by'}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
/** "Workshop" and "Follower" aren't names. */
const isNobody = (name: string) => /^(workshop|follower|anonymous)$/i.test(name)
const inline = (name: string) => (isNobody(name) ? name.toLowerCase() : name)

/** More than this, and only the first is named. */
const MOST = 3

/**
 * The ones a caption is about: its artists and designers, or if there are none, whoever made it.
 * A printer or a publisher is only there if nobody else is.
 */
function captioned(makers: readonly Maker[]): Maker[] {
  const having = (test: (role: string) => boolean) => makers.filter(({role}) => test(role))
  const kinds = [
    having((role) => ARTISTS.has(role) || DESIGNERS.has(role)),
    having((role) => MAKERS.has(role)),
    having((role) => role === 'workmaster'),
  ]
  return kinds.find((one) => one.length > 0) ?? makers.slice(0, 1)
}

/** #### By Line: who made a work, as short as it can truly be said. Empty if nobody's named. */
export function byLine(makers: readonly Maker[]): string {
  const shown = captioned(makers)
  if (shown.length === 0) return ''
  const [first] = shown

  // Those next to each other with one qualifier share it.
  const groups: {qualifier: string; names: string[]}[] = []
  for (const {name, qualifier} of shown) {
    const last = groups.at(-1)
    if (last && last.qualifier === qualifier && !JOINS.has(qualifier)) last.names.push(name)
    else groups.push({qualifier, names: [name]})
  }
  const said = groups
    .map(({qualifier, names}, at) => {
      const list = names.length > MOST ? `${names[0]} and others` : listed(names)
      if (JOINS.has(qualifier)) return ` ${qualifier} ${inline(names[0])}`
      if (at === 0) return qualifier ? `${before(qualifier)} ${list}` : list
      return qualifier ? `, ${before(qualifier)} ${list}` : `; ${list}`
    })
    .join('')

  if (shown.every(({role}) => DESIGNERS.has(role)))
    return `${first.qualifier ? 'Design' : 'Designed by'} ${said}`
  if (first.qualifier) return capital(said)
  if (ARTISTS.has(first.role) || DESIGNERS.has(first.role)) return said
  const role = BY[first.role] ?? first.role
  const isMaker = MAKERS.has(first.role) || first.role === 'workmaster'
  return `${isMaker ? 'Made by' : capital(role)} ${said}`
}

/** #### Maker Lines: everyone a record names, one line each, with what each did. */
export const makerLines = (makers: readonly Maker[]): string[] =>
  makers.map(({name, details, role, qualifier}) => {
    // A few of the names say what they did already.
    if (/^(published|printed) by /i.test(name)) return name
    const who = `${qualifier ? inline(name) : name}${details && ` (${details})`}`
    const isBefore = / (by|of)$/.test(role)
    const what = role && role !== 'artist' && !isBefore ? `, ${role}` : ''
    // "Design attributed to him," and not "designed by attributed to him."
    const start = qualifier
      ? [DESIGNERS.has(role) ? 'design' : '', before(qualifier)].filter(Boolean)
      : isBefore
        ? [role]
        : []
    return capital([...start, who].join(' ')) + what
  })

/** #### Creators Of: those the museum says made it, with no qualifier, for the page's data. */
export const creatorsOf = (makers: readonly Maker[]): {name: string; isGroup: boolean}[] => {
  const shown = captioned(makers)
  return shown
    .filter(
      ({name, role, qualifier}, at) =>
        !qualifier &&
        // "Him, or a follower" is as good as "attributed to."
        shown[at + 1]?.qualifier !== 'or' &&
        !isNobody(name) &&
        !/^(workshop|circle|school|follower)s? (of|or) /i.test(name) &&
        (ARTISTS.has(role) || DESIGNERS.has(role) || MAKERS.has(role) || role === 'workmaster'),
    )
    .map(({name}) => ({name, isGroup: GROUP.test(name)}))
}
const GROUP =
  /\b(factory|studios?|house of|workshops?|company|co\.|group|manufactory|family|associates)(?![\p{L}])/iu

/** #### Names To Find: the names that a typed word can find a work by. */
export const namesToFind = (makers: readonly Maker[]): string[] =>
  captioned(makers).flatMap(({name}) => (isNobody(name) ? [] : [name]))
