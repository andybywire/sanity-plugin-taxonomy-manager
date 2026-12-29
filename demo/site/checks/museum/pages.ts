import {
  EXHIBITIONS_PATH,
  exhibitionPath,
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
  '/?find=dragons',
  '/?find=nothing+like+this',
  EXHIBITIONS_PATH,
  ...museum.vocabulary.concepts.map(roomPath),
  ...museum.exhibitions.map(exhibitionPath),
  ...museum.works.map(workPath),
  ...placesIn(museum).map(({place}) => placePath(place)),
]
await crawl(paths.flatMap(VIEWS), 'For demonstration only.')
