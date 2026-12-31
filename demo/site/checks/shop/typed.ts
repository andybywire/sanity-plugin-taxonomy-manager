import {findTerms} from '../../lib/find.ts'
import {openShops} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {typedWords} from './words.ts'

/** The words people type, each against the term it should offer first. Needs no running site. */
const {reviewed: shop} = await openShops(sites.shop)
let failed = 0
for (const {typed, offers, not = [], why} of typedWords) {
  const found = findTerms(shop, typed)
  const [first] = found
  const wrong = [
    ...((first?.concept.slug ?? null) === offers ? [] : [`should offer ${offers ?? 'nothing'}`]),
    ...not
      .filter((slug) => found.some(({concept}) => concept.slug === slug))
      .map((slug) => `shouldn't offer ${slug}`),
  ]
  if (wrong.length > 0) failed += 1
  const said = first
    ? `${found.map(({concept}) => concept.label).join(', ')} (${first.by}${first.names ? `: ${first.names.join(', ')}` : ''})`
    : 'nothing'
  console.log(`${wrong.length > 0 ? 'FAIL' : 'ok  '} "${typed}": ${said}`)
  if (wrong.length > 0) console.log(`       ${wrong.join('; ')}. ${why}`)
}
console.log(`${typedWords.length - failed} of ${typedWords.length} pass`)
process.exitCode = failed > 0 ? 1 : 0
