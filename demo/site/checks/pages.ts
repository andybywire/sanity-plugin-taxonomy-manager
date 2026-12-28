import {openLibraries} from '../lib/open.ts'
import {articlePath, sites, topicPath} from '../settings.ts'
import {crawl, VIEWS} from './crawl.ts'

/**
 * Opens every article and topic, with "why" off, on, and on with AutoTag's tags, and follows every
 * link on the site to check it leads somewhere: see `crawl.ts`. The site has to be running.
 */
const settings = sites.health
const {reviewed: library} = await openLibraries(settings)
const start = [
  '/',
  '/search',
  '/search?q=heart+disease',
  ...library.articles.map(({slug}) => articlePath(slug)),
  ...library.vocabulary.concepts.map(({slug}) => topicPath(slug)),
].flatMap(VIEWS)
await crawl(start, settings.notice)
console.log(`${library.articles.length} articles and ${library.vocabulary.concepts.length} topics`)
