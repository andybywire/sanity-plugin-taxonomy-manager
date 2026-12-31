import {openTravels} from '../../lib/open.ts'
import {WAYS, sites} from '../../settings.ts'
import {crawl, VIEWS} from '../crawl.ts'

/**
 * Every guide, story and term, the lists and the year, in three views, and every link on them.
 * The site has to be running.
 *
 * The year links to thousands of others like it, so one found on the year's own page isn't opened
 * here. `choices.ts` goes through those.
 */
const {
  reviewed: {guides, stories, vocabularies},
} = await openTravels(sites.travel)
const {documents, concept} = sites.travel.paths
const paths = [
  '/',
  ...WAYS.map((way) => `/?open=${way}`),
  documents.travelStory,
  '/photographs',
  ...guides.map(({slug}) => `${documents.travelGuide}/${slug}`),
  ...stories.map(({slug}) => `${documents.travelStory}/${slug}`),
  ...WAYS.flatMap((way) => vocabularies[way].concepts.map(({slug}) => `${concept}/${slug}`)),
]
const isYear = (path: string) => path === '/' || path.startsWith('/?')
await crawl(paths.flatMap(VIEWS), 'For demonstration only.', {
  opens: (link, from) => !isYear(link) || !isYear(from),
})
