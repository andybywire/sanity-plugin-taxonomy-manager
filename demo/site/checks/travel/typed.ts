import {openTravels} from '../../lib/open.ts'
import {findOffers} from '../../lib/travel-find.ts'
import {sites} from '../../settings.ts'
import {typedWords} from './words.ts'

/** The words people type, each against what it should offer first. Needs no running site. */
const {reviewed: travel} = await openTravels(sites.travel)
let failed = 0
for (const {typed, offers, also = [], not = [], why} of typedWords) {
  const found = findOffers(travel, typed, {
    chosen: {},
    countryNames: sites.travel.countryNames,
  })
  const names = [
    ...found.choices.map(({name, concept}) => concept?.slug ?? name),
    ...found.guides.map(({guide}) => guide.slug),
  ]
  const wanted = offers && Object.values(offers)[0]
  const wrong = [
    ...((names[0] ?? null) === wanted ? [] : [`should offer ${wanted ?? 'nothing'}`]),
    ...also.filter((one) => !names.includes(one)).map((one) => `should offer ${one} too`),
    ...not.filter((one) => names.includes(one)).map((one) => `shouldn't offer ${one}`),
  ]
  if (wrong.length > 0) failed += 1
  const said = [
    ...found.choices.map((one) => (one.why ? `${one.name} (${one.why})` : one.name)),
    ...found.guides.map(({guide, why: reason}) =>
      reason ? `${guide.title} (${reason})` : guide.title,
    ),
  ]
  console.log(`${wrong.length > 0 ? 'FAIL' : 'ok  '} "${typed}": ${said.join('; ') || 'nothing'}`)
  if (wrong.length > 0) console.log(`       ${wrong.join('; ')}. ${why}`)
}
console.log(`${typedWords.length - failed} of ${typedWords.length} pass`)
process.exitCode = failed > 0 ? 1 : 0
