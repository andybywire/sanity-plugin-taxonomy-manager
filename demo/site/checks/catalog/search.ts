import type {Item} from '../../lib/catalog.ts'
import {openCatalogs} from '../../lib/open.ts'
import {search, type Result} from '../../lib/search.ts'
import {sites} from '../../settings.ts'
import {searchChecks} from './queries.ts'

/** Runs the fifteen searches in `queries.ts`, and says what each column found and missed. */
const {reviewed: catalog} = await openCatalogs(sites.university)

let failed = 0
for (const {query, kind, tests, finds, never = [], vocabularyHelps} of searchChecks) {
  const results = search(catalog, query)
  const ids = (list: Result<Item>[]) =>
    list
      .filter(({article}) => !kind || article.kind === kind)
      .map(({article}) => `${article.kind}/${article.slug}`)
  const plain = ids(results.plain)
  const known = ids(results.vocabulary)
  const missed = finds.filter((id) => !known.includes(id))
  const wrong = never.filter((id) => known.includes(id) || plain.includes(id))
  const added = known.filter((id) => !plain.includes(id)).length
  const problems = [
    missed.length > 0 && `missed ${missed.join(', ')}`,
    wrong.length > 0 && `shouldn't have ${wrong.join(', ')}`,
    vocabularyHelps && added === 0 && 'the vocabulary added nothing',
    !vocabularyHelps && added > 0 && `the vocabulary added ${added}`,
  ].filter(Boolean)
  if (problems.length > 0) failed += 1

  const recall = (list: string[]) =>
    `${finds.filter((id) => list.includes(id)).length} of ${finds.length} wanted, ${list.length} shown`
  console.log(`${problems.length > 0 ? 'FAIL' : 'ok  '} "${query}": ${tests}`)
  console.log(`     plain: ${recall(plain)}. With the vocabulary: ${recall(known)}`)
  for (const problem of problems) console.log(`     ${problem}`)
}
console.log(`\n${searchChecks.length - failed} of ${searchChecks.length} pass`)
process.exitCode = failed > 0 ? 1 : 0
