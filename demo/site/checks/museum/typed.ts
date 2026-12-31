import {findInMuseum} from '../../lib/museum-find.ts'
import {openMuseums} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {typedWords} from './words.ts'

/** The words people type, each against what it should offer first. Needs no running site. */
const {reviewed: museum} = await openMuseums(sites.museum)
let failed = 0
for (const {typed, offers, also = [], not = [], why} of typedWords) {
  const {themes, places, exhibitions, works, only} = findInMuseum(museum, typed, sites.museum)
  // In the order the page lists them.
  const names = [
    ...themes.map(({theme}) => theme.slug),
    ...places.map(({place}) => place),
    ...exhibitions.map(({slug}) => slug),
    ...works.map(({slug}) => slug),
  ]
  const wanted = offers && Object.values(offers)[0]
  const wrong = [
    ...((names[0] ?? null) === wanted ? [] : [`should offer ${wanted ?? 'nothing'} first`]),
    ...also.filter((one) => !names.includes(one)).map((one) => `should offer ${one} too`),
    ...not.filter((one) => names.includes(one)).map((one) => `shouldn't offer ${one}`),
  ]
  if (wrong.length > 0) failed += 1
  const said = [
    ...themes.map(({theme, why: reason}) => (reason ? `${theme.label} (${reason})` : theme.label)),
    ...places.map(({place, works: from}) => `From ${place}, ${from.length} works`),
    ...exhibitions.map(({title}) => `${title}, an exhibition`),
    ...(works.length > 0 ? [`${works.length} works by title or maker`] : []),
  ]
  console.log(
    `${wrong.length > 0 ? 'FAIL' : 'ok  '} "${typed}": ${said.join('; ') || 'nothing'}${only ? '. Enter opens it' : ''}`,
  )
  if (wrong.length > 0) console.log(`       ${wrong.join('; ')}. ${why}`)
}
console.log(`${typedWords.length - failed} of ${typedWords.length} pass`)
process.exitCode = failed > 0 ? 1 : 0
