import {openTravels} from '../../lib/open.ts'
import {alike, allTags} from '../../lib/travel.ts'
import {sites} from '../../settings.ts'

/**
 * How many of the guides each writer picked by hand are among the four that share its tags.
 * **A measure, and not a target:** nothing in `alike` knows about the picks.
 */
const both = await openTravels(sites.travel)
for (const [name, travel] of Object.entries(both)) {
  const picks = travel.guides.flatMap((guide) => {
    const shown = alike(travel, guide).map((one) => one.guide)
    return guide.picked.map((pick) => ({
      guide,
      pick,
      isShown: shown.includes(pick),
      shares: allTags(guide).filter((tag) => allTags(pick).includes(tag)).length,
    }))
  })
  const shown = picks.filter(({isShown}) => isShown).length
  const sharing = picks.filter(({shares}) => shares > 0).length
  console.log(
    `With ${name === 'reviewed' ? 'the reviewed tags' : 'AutoTag’s tags'}: ${shown} of ${picks.length} shown, and ${sharing} share a tag`,
  )
  if (name === 'reviewed')
    for (const {guide, pick, isShown, shares} of picks)
      if (!isShown) console.log(`    not shown: ${guide.title} -> ${pick.title}, ${shares} shared`)
  const short = travel.guides.filter((guide) => alike(travel, guide).length < 4)
  if (short.length > 0)
    console.log(`    fewer than four: ${short.map(({title}) => title).join(', ')}`)
}
