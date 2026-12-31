import {openShops} from '../../lib/open.ts'
import {
  EMPTY_SENTENCE,
  fitting,
  optionsFor,
  sentenceParams,
  withChoice,
  type Sentence,
} from '../../lib/sentence.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {sentenceText, shortSentence} from '../../lib/wording.ts'
import {QUESTIONS, sites, type Question} from '../../settings.ts'
import {inParallel, site} from '../browser.ts'

/**
 * Every option of every blank, and every pair of them, on the running site: the count beside each
 * is the number of products it shows, and nothing that can be chosen shows nothing. The same is
 * read twice, from the rules and from the pages, so one can't hide the other's mistake.
 *
 *   node checks/shop/sentences.ts --read   print every sentence of one term, and 60 pairs
 */
const {reviewed: shop} = await openShops(sites.shop)
const problems: string[] = []

const allOptions = (sentence: Sentence, question: Question) =>
  optionsFor(shop, sentence, question).flatMap(({top, options}) =>
    top ? [top, ...options] : options,
  )

type Pair = {sentence: Sentence; first: Concept; second?: Concept}
const singles: Pair[] = QUESTIONS.flatMap((question) =>
  shop.answers[question].concepts.map((first) => ({
    sentence: withChoice(EMPTY_SENTENCE, question, first),
    first,
  })),
)
const pairs: Pair[] = QUESTIONS.flatMap((one, at) =>
  QUESTIONS.slice(at + 1).flatMap((other) =>
    shop.answers[one].concepts.flatMap((first) =>
      shop.answers[other].concepts.map((second) => ({
        sentence: withChoice(withChoice(EMPTY_SENTENCE, one, first), other, second),
        first,
        second,
      })),
    ),
  ),
)

if (process.argv.includes('--read')) {
  for (const {sentence, first} of singles)
    console.log(`${first.label}: ${sentenceText(sentence.choices)}`)
  console.log('\nTogether:')
  const live = pairs.filter(({sentence}) => fitting(shop, sentence).length > 0)
  // Spread through the list, and the same every time.
  for (let at = 0; at < 60; at++)
    console.log(shortSentence(live[Math.floor((at * live.length) / 60)].sentence.choices))
  process.exit(0)
}

const address = (sentence: Sentence, more: Record<string, string> = {}) =>
  `/?${new URLSearchParams({...sentenceParams(sentence), ...more})}`
const open = async (path: string) => {
  const response = await fetch(site + path)
  if (response.status !== 200) problems.push(`${path} answered ${response.status}`)
  return response.text()
}
const rows = (html: string) => (html.match(/<li class="product-row"/g) ?? []).length

let empty = 0
await inParallel([...singles, ...pairs], 12, async ({sentence, first, second}) => {
  const path = address(sentence)
  const html = await open(path)
  const [shown, right] = [rows(html), fitting(shop, sentence).length]
  if (shown !== right) problems.push(`${path} shows ${shown} products, and ${right} fit`)
  // The scent switch, by the same rule as an option.
  const unscented = fitting(shop, {...sentence, noScent: true}).length
  const said = html.match(/No added scent(?:<!-- -->| )*<span class="option-count">(\d+)/)?.[1]
  const canTurnOn = /role="switch"[^>]*>(?:(?!<\/button>).)*No added scent/s.test(html)
  if (Number(said) !== unscented)
    problems.push(`${path}: no added scent says ${said}, not ${unscented}`)
  if (canTurnOn !== unscented > 0)
    problems.push(
      `${path}: no added scent, with ${unscented}, ${canTurnOn ? 'can' : "can't"} be turned on`,
    )
  if (shown > 0) return
  empty += 1
  if (!html.includes('Nothing here is all of that')) problems.push(`${path} doesn't say it's empty`)
  // Alone, a term has nothing to drop. Together, something always helps.
  if (second && !/Without <!-- -->|Without “/.test(html))
    problems.push(`${path} offers nothing to drop`)
  if (!second) problems.push(`${first.label} alone finds nothing`)
})

// The options, as each page draws them: with nothing chosen, and with each term chosen.
let read = 0
const starts = [{sentence: EMPTY_SENTENCE}, ...singles, {sentence: {choices: {}, noScent: true}}]
await inParallel(
  starts.flatMap(({sentence}) => QUESTIONS.map((question) => ({sentence, question}))),
  12,
  async ({sentence, question}) => {
    const path = address(sentence, {open: question})
    const html = await open(path)
    const drawn = [
      ...html.matchAll(
        /<(a|span) class="option(?: is-none)?"[^>]*>(?:<span class="option-label">)?([^<]+)(?:<\/span>)?(?:<!-- -->| )*<span class="option-count">(\d+)<\/span>/g,
      ),
    ]
    const wanted = allOptions(sentence, question)
    if (drawn.length !== wanted.length)
      problems.push(`${path} draws ${drawn.length} options, not ${wanted.length}`)
    for (const [, element, label, number] of drawn) {
      read += 1
      const option = wanted.find(
        ({concept}) => concept.label === label.trim().replaceAll('&amp;', '&'),
      )
      if (!option) {
        problems.push(`${path} draws an option called "${label}"`)
        continue
      }
      const found = fitting(shop, withChoice(sentence, question, option.concept)).length
      if (Number(number) !== found)
        problems.push(`${path}: ${label} says ${number}, and choosing it gives ${found}`)
      if ((element === 'a') !== found > 0)
        problems.push(
          `${path}: ${label}, with ${found}, ${element === 'a' ? 'can' : "can't"} be chosen`,
        )
    }
  },
)

console.log(
  `${singles.length} terms alone and ${pairs.length} pairs opened. ${empty} pairs have nothing, and each says so`,
)
console.log(`${read} options read on ${starts.length * QUESTIONS.length} pages with a blank open`)
console.log(problems.length > 0 ? problems.slice(0, 40).join('\n') : 'Every count is what it shows')
process.exitCode = problems.length > 0 ? 1 : 0
