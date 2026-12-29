import {greatWorks} from '../../lib/front.ts'
import {
  COLLECTION_PATH,
  EXHIBITIONS_PATH,
  exhibitionPath,
  PLAN_PATH,
  placePath,
  roomPath,
  workPath,
} from '../../lib/museum-jsonld.ts'
import {placesIn} from '../../lib/museum.ts'
import {openMuseums} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {crawl, VIEWS} from '../crawl.ts'

/** Every room, work, exhibition and place, and the plan, in three views, and every link on them. */
const {reviewed: museum} = await openMuseums(sites.museum)
const paths = [
  '/',
  ...greatWorks(museum).map(({work}) => `/?work=${work.slug}`),
  PLAN_PATH,
  `${PLAN_PATH}?find=dragons`,
  `${PLAN_PATH}?find=nothing+like+this`,
  COLLECTION_PATH,
  EXHIBITIONS_PATH,
  ...museum.vocabulary.concepts.map(roomPath),
  ...museum.exhibitions.map(exhibitionPath),
  ...museum.works.map(workPath),
  ...placesIn(museum).map(({place}) => placePath(place)),
]
await crawl(paths.flatMap(VIEWS), 'For demonstration only.')
