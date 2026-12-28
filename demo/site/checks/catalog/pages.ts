import {openCatalogs} from '../../lib/open.ts'
import {KINDS, sites} from '../../settings.ts'
import {crawl, VIEWS} from '../crawl.ts'
import {expertChecks, searchChecks} from './queries.ts'

/**
 * Opens every program, course, person, subject and map, with "why" off, on, and on with AutoTag's
 * tags, and follows every link: see `../crawl.ts`. The site has to be running.
 */
const settings = sites.university
const {reviewed: catalog} = await openCatalogs(settings)
const ask = (query: string) => new URLSearchParams({q: query}).toString()
const start = [
  '/',
  '/search',
  '/experts',
  '/connections',
  ...KINDS.map((kind) => settings.kinds[kind].path),
  ...searchChecks.map(({query}) => `/search?${ask(query)}`),
  ...expertChecks.map(({query}) => `/experts?${ask(query)}`),
  ...catalog.articles.flatMap(({kind, slug}) => [
    `${settings.kinds[kind].path}/${slug}`,
    `/connections/${kind}/${slug}`,
  ]),
  ...catalog.vocabulary.concepts.flatMap(({slug}) => [
    `${settings.paths.concept}/${slug}`,
    `/connections/subject/${slug}`,
  ]),
].flatMap(VIEWS)
await crawl(start, settings.notice)
console.log(
  `${catalog.articles.length} programs, courses and people, and ${catalog.vocabulary.concepts.length} subjects`,
)
