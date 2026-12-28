import {evidenceReason, findExperts} from '../../lib/experts.ts'
import {openCatalogs} from '../../lib/open.ts'
import {sites} from '../../settings.ts'
import {expertChecks} from './queries.ts'

/** Runs the ten looks for an expert in `queries.ts`, and says who each found, and why. */
const {reviewed: catalog} = await openCatalogs(sites.university)

let failed = 0
for (const {query, tests, finds, never = [], first = []} of expertChecks) {
  const {experts} = findExperts(catalog, query)
  const slugs = experts.map(({person}) => person.slug)
  const missed = finds.filter((slug) => !slugs.includes(slug))
  const wrong = never.filter((slug) => slugs.includes(slug))
  const late = first.filter((slug) => slugs.indexOf(slug) >= first.length)
  const silent = experts.filter(({evidence}) => evidence.length === 0)
  const problems = [
    missed.length > 0 && `missed ${missed.join(', ')}`,
    wrong.length > 0 && `shouldn't have ${wrong.join(', ')}`,
    late.length > 0 && `should be first: ${late.join(', ')}`,
    finds.length === 0 && slugs.length > 0 && `should find nobody, and found ${slugs.join(', ')}`,
    silent.length > 0 && 'lists someone without saying why',
  ].filter(Boolean)
  if (problems.length > 0) failed += 1
  console.log(`${problems.length > 0 ? 'FAIL' : 'ok  '} "${query}": ${tests}`)
  for (const {person, evidence, step} of experts.slice(0, 10))
    console.log(`     ${step}: ${person.title}. ${evidence.map(evidenceReason).join('. ')}`)
  for (const problem of problems) console.log(`     ${problem}`)
}
console.log(`\n${expertChecks.length - failed} of ${expertChecks.length} pass`)
process.exitCode = failed > 0 ? 1 : 0
