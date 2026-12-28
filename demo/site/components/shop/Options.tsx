import Link from 'next/link'

import {findCollections, findTerms, type FoundTerm} from '../../lib/find.ts'
import {
  chosen,
  countWith,
  EMPTY_SENTENCE,
  optionsFor,
  sentenceParams,
  withChoice,
  type Option,
  type Sentence,
} from '../../lib/sentence.ts'
import type {Shop} from '../../lib/shop.ts'
import {viewHref, viewParams, type View} from '../../lib/view.ts'
import {count, listed} from '../../lib/words-for.ts'
import {words} from '../../lib/wording.ts'
import {sites, type Question} from '../../settings.ts'
import {FindBox} from './FindBox.tsx'
import {KeepPlace} from './KeepPlace.tsx'
import {collectionPath, sentenceHref} from './links.ts'
import {ASK_ID} from './places.ts'

type Props = {shop: Shop; sentence: Sentence; view: View}

/** One thing to fill a blank with, and how many products that would leave. */
function Choice({
  question,
  option: {concept, count: left},
  sentence,
  view,
}: Omit<Props, 'shop'> & {question: Question; option: Option}) {
  const here = sentence.choices[question] === concept
  // One that would leave nothing is text, not a link, so it can't be chosen.
  if (left === 0)
    return (
      <span className="option is-none">
        <span className="option-label">{concept.label}</span>{' '}
        <span className="option-count">0</span>
      </span>
    )
  return (
    <Link
      className="option"
      href={sentenceHref(withChoice(sentence, question, concept), view)}
      scroll={false}
      aria-current={here ? 'true' : undefined}
    >
      {concept.label} <span className="option-count">{left}</span>
      <span className="unseen"> {left === 1 ? 'thing' : 'things'}</span>
    </Link>
  )
}

/** Why a term was offered. **A hidden name is never said.** */
const explain = ({concept, names = []}: FoundTerm) =>
  names.length === 0
    ? undefined
    : names.length === 1
      ? `${names[0]} is another name for ${concept.label}.`
      : `${listed(names)} are other names for ${concept.label}.`

/** What was typed, and the terms it offers, whichever blank each one fills. */
function Offers({
  shop,
  sentence,
  view,
  typed,
  open,
}: Props & {typed: string; open: Question | undefined}) {
  const collections = findCollections(shop, typed)
  const found = findTerms(shop, typed)
  // A type with that name is what was meant, and not terms that share a word with it.
  const all = collections.length > 0 ? found.filter(({by}) => by !== 'part') : found
  const inOpen = open ? all.filter(({question}) => question === open) : []
  const elsewhere = all.filter(({question}) => question !== open)
  const partly = all[0]?.by === 'part'
  const total = all.length + collections.length
  const others = chosen(sentence)

  // Under the open blank's own heading, when there is one.
  const Heading = open ? 'h3' : 'h2'

  const list = (found: readonly FoundTerm[]) => (
    <ul className="offers">
      {found.map((one) => {
        const {concept, question} = one
        const left = countWith(shop, sentence, question, concept)
        const alone = left === 0 ? countWith(shop, EMPTY_SENTENCE, question, concept) : 0
        const reason = explain(one)
        return (
          <li key={concept.id}>
            <Choice {...{question, sentence, view}} option={{concept, count: left}} />
            <p>
              {question !== open && <>{sites.shop.questions[question].name}. </>}
              {reason}
              {left === 0 && others.length > 0 && <> Nothing, with the rest of your sentence. </>}
              {left === 0 && alone > 0 && (
                <Link
                  href={sentenceHref(withChoice(EMPTY_SENTENCE, question, concept), view)}
                  scroll={false}
                >
                  Start again with it, {alone}
                </Link>
              )}
            </p>
          </li>
        )
      })}
    </ul>
  )
  return (
    <>
      <p className="offers-say" role="status">
        {total === 0
          ? `Nothing here is called “${typed}.” This looks through concerns, ingredients, values, routine steps and types, and not the names of products.`
          : partly
            ? `Nothing here is called “${typed}.” ${all.length === 1 ? 'This shares' : 'These share'} a word with it.`
            : open && inOpen.length === 0
              ? `Nothing here for “${typed}” in this blank, but it fits elsewhere.`
              : `${count(total, 'match', 'matches')} for “${typed}.”`}
      </p>
      {inOpen.length > 0 && list(inOpen)}
      {elsewhere.length > 0 && (
        <>
          {inOpen.length > 0 && <Heading>For another blank</Heading>}
          {list(elsewhere)}
        </>
      )}
      {collections.length > 0 && (
        <>
          <Heading>By type</Heading>
          <ul className="offers">
            {collections.map((collection) => (
              <li key={collection.id}>
                <Link className="option" href={viewHref(collectionPath(collection), view)}>
                  {collection.title}{' '}
                  <span className="option-count">{collection.products.length}</span>
                  <span className="unseen"> things</span>
                </Link>
                <p>{collection.description}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

/** The words that would empty a blank: "any concern". */
const Any = ({question, sentence, view}: Omit<Props, 'shop'> & {question: Question}) =>
  sentence.choices[question] ? (
    <Link
      className="option is-any"
      href={sentenceHref(withChoice(sentence, question, undefined), view)}
      scroll={false}
    >
      {question === 'step' ? 'Any step' : `A${words(question).slice(1)}`}
    </Link>
  ) : null

/**
 * #### Options
 * What the open blank can be filled with, in the page and not over it, each with its count. With
 * none open it's only a place to type a word, for whichever blank that fits.
 */
export function Options({
  shop,
  sentence,
  view,
  open,
  typed,
}: Props & {open: Question | undefined; typed: string}) {
  const groups = open && !typed ? optionsFor(shop, sentence, open) : []
  const Item = ({option}: {option: Option}) => (
    <Choice {...{sentence, view, option}} question={open!} />
  )
  return (
    <section className={open ? 'options is-open' : 'options'} aria-label="Fill in the sentence">
      <KeepPlace open={open ?? null} close={sentenceHref(sentence, view)} />
      {open && (
        <div className="options-head">
          <h2 id={ASK_ID} tabIndex={-1}>
            {sites.shop.questions[open].ask}
          </h2>
          <Link href={sentenceHref(sentence, view)} scroll={false}>
            Close
          </Link>
        </div>
      )}
      <FindBox
        live
        value={typed}
        keep={{...sentenceParams(sentence), ...(open ? {open} : {}), ...viewParams(view)}}
        label={open ? 'Type to find one' : 'Or type a word'}
        placeholder={open ? sites.shop.questions[open].try : sites.shop.trySearches[0]}
      />
      {typed && <Offers {...{shop, sentence, view, typed, open}} />}
      {open && !typed && (
        <>
          <Any question={open} sentence={sentence} view={view} />
          {groups.map(({top, options}) =>
            top ? (
              <div className="option-group" key={top.concept.id}>
                <Item option={top} />
                <ul>
                  {options.map((option) => (
                    <li key={option.concept.id}>
                      <Item option={option} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="option-flat" key="flat">
                {options.map((option) => (
                  <li key={option.concept.id}>
                    <Item option={option} />
                  </li>
                ))}
              </ul>
            ),
          )}
          {view.why && (
            <p className="why-label">
              Each number is how many things it would leave, with the rest of the sentence as it is.
              One that would leave none can’t be chosen
            </p>
          )}
        </>
      )}
    </section>
  )
}
