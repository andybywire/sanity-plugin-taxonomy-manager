import {KINDS} from '../settings.ts'
import {ofKind, type Catalog, type Item} from './catalog.ts'
import type {ConnectionsMap} from './connections.ts'
import {mention, SKOS, term, wholeTerm, type Json, type JsonLd} from './jsonld.ts'
import type {Concept, Vocabulary} from './vocabulary.ts'

/**
 * JSON-LD for the catalog's pages, with schema.org's own types. An item's `@id` is its page's
 * address, read against the site's own, and a subject's is its identifier in the vocabulary.
 *
 * schema.org has no property for what a program is about, so Dublin Core's `subject` says it.
 */
const CONTEXT = ['https://schema.org', {skos: SKOS, dcterms: 'http://purl.org/dc/terms/'}]

type Site = {name: string; welcome: string}
export type ItemPath = (item: Item) => string

/** The invented university. Said here too, for a reader that sees only the data. */
const university = ({name}: Site): JsonLd => ({
  '@type': 'CollegeOrUniversity',
  name,
  description: 'An invented university, for demonstration.',
})

/** "2 years" as a duration, or nothing for a range. */
function duration(length = ''): string | undefined {
  const [, n, unit] = /^(\d+) (year|month)s?$/.exec(length) ?? []
  return n && `P${n}${unit === 'year' ? 'Y' : 'M'}`
}

const some = (name: string, value: Json | undefined): JsonLd =>
  value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
    ? {}
    : {[name]: value}

/** An item by its page and name, for a page that isn't about it. */
const mentionItem = (item: Item, path: ItemPath): JsonLd => ({
  '@type': TYPES[item.kind],
  '@id': path(item),
  name: item.title,
})

const TYPES = {
  program: 'EducationalOccupationalProgram',
  course: 'Course',
  person: 'Person',
} as const

/**
 * What the data says of one item.
 *
 * @param lists - the items it lists by hand, of those to be named
 * @param subjects - its subjects, as terms or as mentions of them
 */
function describe(item: Item, site: Site, path: ItemPath, lists: Json[], subjects: Json[]): JsonLd {
  const {kind, facts, title, description} = item
  const base = {
    '@type': TYPES[kind],
    '@id': path(item),
    name: title,
    ...some('description', description),
  }
  if (kind === 'program')
    return {
      ...base,
      // "Undeclared" says there's no credential yet.
      ...some(
        'educationalCredentialAwarded',
        facts.degree === 'Undeclared' ? undefined : facts.degree,
      ),
      ...some('timeToComplete', duration(facts.length)),
      ...some('educationalProgramMode', facts.format),
      provider: university(site),
      ...some('hasCourse', lists),
      ...some('dcterms:subject', subjects),
    }
  if (kind === 'course')
    return {
      ...base,
      ...some('courseCode', facts.code),
      ...some('educationalLevel', facts.level),
      ...some('numberOfCredits', facts.credits ? Number(facts.credits) : undefined),
      provider: university(site),
      ...(lists.length > 0
        ? {hasCourseInstance: {'@type': 'CourseInstance', instructor: lists}}
        : {}),
      ...some('about', subjects),
    }
  return {
    ...base,
    ...some('jobTitle', facts.role),
    affiliation: facts.department
      ? {'@type': 'Organization', name: facts.department, parentOrganization: university(site)}
      : university(site),
    ...some('knowsAbout', subjects),
  }
}

export function itemJsonLd(item: Item, {vocabulary}: Catalog, site: Site, path: ItemPath): JsonLd {
  return {
    '@context': CONTEXT,
    '@type': 'WebPage',
    name: item.title,
    url: path(item),
    ...some('about', item.topics.map(mention)),
    mainEntity: describe(
      item,
      site,
      path,
      item.lists.map((other) => mentionItem(other, path)),
      item.topics.map((concept) => term(concept, vocabulary)),
    ),
  }
}

export function subjectJsonLd(
  concept: Concept,
  catalog: Catalog,
  page: string,
  path: ItemPath,
): JsonLd {
  return {
    '@context': CONTEXT,
    '@type': 'CollectionPage',
    name: concept.label,
    url: page,
    about: wholeTerm(concept, catalog.vocabulary),
    ...some(
      'mentions',
      KINDS.flatMap((kind) =>
        ofKind(catalog.within(concept), kind).map((item) => mentionItem(item, path)),
      ),
    ),
  }
}

/** #### Map JSON-LD: a map's items, subjects and links, and nothing it doesn't show. */
export function mapJsonLd(
  {focus, groups, links}: ConnectionsMap,
  catalog: Catalog,
  site: Site,
  page: string,
  path: ItemPath,
): JsonLd {
  const nodes = [focus, ...groups.flatMap((group) => group.nodes)]
  const shown = new Set(nodes.map(({item, concept}) => item ?? concept))
  const graph = nodes.map(({item, concept}): JsonLd => {
    if (item)
      return describe(
        item,
        site,
        path,
        item.lists.filter((other) => shown.has(other)).map((other) => ({'@id': path(other)})),
        // Every subject that gives a link on the map its reason, whether or not it has a place.
        item.topics
          .filter(
            (topic) =>
              shown.has(topic) ||
              links.some(({tag, to}) => tag === topic && to === `${item.kind}/${item.slug}`),
          )
          .map(mention),
      )
    const {broader, narrower, related} = concept!
    const on = (list: Concept[]) => list.filter((other) => shown.has(other)).map(mention)
    return {
      ...term(concept!, catalog.vocabulary),
      '@type': ['DefinedTerm', 'skos:Concept'],
      ...some('skos:broader', on(broader)),
      ...some('skos:narrower', on(narrower)),
      ...some('skos:related', on(related)),
    }
  })
  return {
    '@context': CONTEXT,
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': page,
        name: `Connections: ${focus.label}`,
        about: {'@id': focus.item ? path(focus.item) : focus.concept!.iri},
      },
      ...graph,
    ],
  }
}

/** For the pages that list things: the home page, the indexes, search and the expert finder. */
export function listJsonLd(
  type: 'WebSite' | 'CollectionPage' | 'SearchResultsPage',
  {
    name,
    url,
    about,
    items = [],
    path,
  }: {
    name: string
    url: string
    about?: Concept[]
    items?: readonly Item[]
    path: ItemPath
  },
  vocabulary: Vocabulary,
): JsonLd {
  return {
    '@context': CONTEXT,
    '@type': type,
    name,
    url,
    ...some(
      'about',
      about?.map((concept) => term(concept, vocabulary)),
    ),
    ...some(
      'mentions',
      items.map((item) => mentionItem(item, path)),
    ),
  }
}
