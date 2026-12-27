import {openLibraries} from '../lib/open.ts'
import {search} from '../lib/search.ts'
import {sites} from '../settings.ts'
import {searchChecks} from './queries.ts'

/** Runs the fifteen searches in `queries.ts`, and says what each column found and missed. */
const {reviewed: library} = await openLibraries(sites.health)

let failed = 0
for (const {query, tests, finds, never = [], vocabularyHelps} of searchChecks) {
  const {plain, vocabulary, onlyVocabulary, parts} = search(library, query)
  const slugs = (list: typeof plain) => list.map(({article}) => article.slug)
  const has = {plain: slugs(plain), vocabulary: slugs(vocabulary)}
  const missed = finds.filter((slug) => !has.vocabulary.includes(slug))
  const wrong = never.filter((slug) => has.vocabulary.includes(slug) || has.plain.includes(slug))
  const others = has.vocabulary.filter((slug) => !finds.includes(slug))
  const problems = [
    missed.length > 0 && `missed ${missed.join(', ')}`,
    wrong.length > 0 && `shouldn't have ${wrong.join(', ')}`,
    vocabularyHelps && onlyVocabulary.size === 0 && 'the vocabulary added nothing',
    !vocabularyHelps && onlyVocabulary.size > 0 && `the vocabulary added ${onlyVocabulary.size}`,
  ].filter(Boolean)
  if (problems.length > 0) failed += 1

  const recall = (list: string[]) =>
    `${finds.filter((slug) => list.includes(slug)).length} of ${finds.length} wanted, ${list.length} shown`
  console.log(`${problems.length > 0 ? 'FAIL' : 'ok  '} "${query}": ${tests}`)
  console.log(`     plain: ${recall(has.plain)}. With the vocabulary: ${recall(has.vocabulary)}`)
  const topics = parts.flatMap((part) =>
    part.topics.map(({concept, by}) => `${concept.label} (${by})`),
  )
  if (topics.length > 0) console.log(`     topics: ${topics.join(', ')}`)
  if (others.length > 0) console.log(`     also shown: ${others.slice(0, 12).join(', ')}`)
  for (const problem of problems) console.log(`     ${problem}`)
}
console.log(`\n${searchChecks.length - failed} of ${searchChecks.length} pass`)
process.exitCode = failed > 0 ? 1 : 0
