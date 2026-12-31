import {elsewhere, inRoom, leftOut} from '../../lib/museum.ts'
import {openMuseums} from '../../lib/open.ts'
import {sites} from '../../settings.ts'

/**
 * What every work's page shows as sharing its themes, with each set of themes: each has to share
 * what it says it does, and come from another department and another place. The same for what an
 * exhibition left out. Then twenty to be read by someone else. Needs no running site.
 */
const both = await openMuseums(sites.museum)
const problems: string[] = []
for (const [tags, museum] of Object.entries(both)) {
  let shown = 0
  let alone = 0
  const themed = museum.works.filter(({themes}) => themes.length > 0)
  for (const work of themed) {
    const others = elsewhere(museum, work)
    if (others.length === 0) alone += 1
    shown += others.length
    const wrong = (problem: string) =>
      problems.push(`${tags}, ${work.title.slice(0, 50)}: ${problem}`)
    if (others.length > 4) wrong(`${others.length} are shown`)
    if (new Set(others.map(({work: {id}}) => id)).size < others.length) wrong('one is there twice')
    for (const {work: other, shared} of others) {
      if (shared.length === 0) wrong(`${other.title} shares nothing`)
      if (shared.some((theme) => inRoom(other, theme).length === 0 || !work.themes.includes(theme)))
        wrong(`${other.title} doesn’t share all it says`)
      if (other.record.department === work.record.department)
        wrong(`${other.title} is from the same department`)
      if (other.place === work.place) wrong(`${other.title} is from ${work.place} too`)
    }
  }
  for (const exhibition of museum.exhibitions)
    for (const {work, shared} of leftOut(museum, exhibition)) {
      if (exhibition.works.includes(work))
        problems.push(`${exhibition.title}: ${work.title} is in it`)
      if (shared.some((theme) => !work.themes.includes(theme)))
        problems.push(`${exhibition.title}: ${work.title} doesn’t share its themes`)
    }
  console.log(
    `${tags}: ${shown} shown on ${themed.length - alone} works’ pages. ${alone} works with a theme have none to show`,
  )
}
const {reviewed} = both
const themed = reviewed.works.filter((work) => elsewhere(reviewed, work).length > 0)
console.log('\nTwenty, to read:')
for (let at = 0; at < 20; at++) {
  const work = themed[Math.floor((at * themed.length) / 20)]
  console.log(`${work.title.slice(0, 60)} (${work.place}, ${work.record.department})`)
  for (const {work: other, shared} of elsewhere(reviewed, work))
    console.log(
      `   ${shared.map(({label}) => label).join(' + ')}: ${other.title.slice(0, 60)} (${other.place}, ${other.record.department})`,
    )
}
console.log(
  problems.length > 0
    ? problems.slice(0, 40).join('\n')
    : '\nAll share what they say, and come from elsewhere',
)
process.exitCode = problems.length > 0 ? 1 : 0
