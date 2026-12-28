import type {Metadata} from 'next'
import Link from 'next/link'
import {redirect} from 'next/navigation'

import {Drawing} from '../components/shop/Drawing.tsx'
import {collectionPath, sentenceHref, termPath} from '../components/shop/links.ts'
import {Options} from '../components/shop/Options.tsx'
import {Behind, Page} from '../components/shop/Page.tsx'
import {GuideRows, ProductRows} from '../components/shop/Rows.tsx'
import {Sentence} from '../components/shop/Sentence.tsx'
import {findAll, whyFilled} from '../lib/find.ts'
import {contradictsItsList} from '../lib/scents.ts'
import {
  chosen,
  drops,
  fitting,
  fittingGuides,
  readSentence,
  sentenceParams,
  withChoice,
  type Choice,
  type Sentence as Said,
} from '../lib/sentence.ts'
import {sentenceJsonLd} from '../lib/shop-jsonld.ts'
import {tagFor, type Tagged} from '../lib/shop.ts'
import {param, PLAIN_VIEW, readView, viewHref, type SearchParams} from '../lib/view.ts'
import {count, listed} from '../lib/words-for.ts'
import {shortSentence, words} from '../lib/wording.ts'
import {QUESTIONS} from '../settings.ts'
import {getShop, settings} from './shop-data.ts'

type Props = {searchParams: Promise<SearchParams>}

/** Guides to start from, with every blank empty. */
const GUIDES_SHOWN = 4

export async function generateMetadata({searchParams}: Props): Promise<Metadata> {
  const {sentence} = readSentence(await searchParams, await getShop(PLAIN_VIEW))
  const filled = QUESTIONS.some((question) => sentence.choices[question])
  return filled ? {title: shortSentence(sentence.choices).slice(0, -1)} : {}
}

/** Why something is in the results: its tag for each blank, and the scent switch. */
const reasons = (one: Tagged, {choices, noScent}: Said, isProduct: boolean) => {
  const tags = QUESTIONS.flatMap((question) => {
    const concept = choices[question]
    const tag = concept && tagFor(one, question, concept)
    if (!tag) return []
    return [tag === concept ? tag.label : `${tag.label}, which is under ${concept.label}`]
  })
  return [
    ...(tags.length > 0 ? [`Tagged ${listed(tags)}`] : []),
    ...(noScent && isProduct ? ['Nothing scented in its ingredient list'] : []),
  ].join('. ')
}

export default async function Home({searchParams}: Props) {
  const params = await searchParams
  const view = readView(params)
  const shop = await getShop(view)
  const {sentence, unknown} = readSentence(params, shop)
  const {choices, noScent} = sentence
  const open = QUESTIONS.find((question) => question === param(params, 'open'))
  const typed = param(params, 'find').trim().slice(0, 80)
  if (typed && param(params, 'go') === 'on') {
    // Enter, or Find. With one thing it can mean, that fills its blank. Otherwise it's only looked for.
    const {only} = findAll(shop, typed, {sentence, open})
    redirect(
      only
        ? sentenceHref(withChoice(sentence, only.question, only.concept), view, {said: typed})
        : sentenceHref(sentence, view, {open, find: typed}),
    )
  }
  const said = param(params, 'said').trim().slice(0, 80)
  const filled = said
    ? QUESTIONS.flatMap((question) => {
        const concept = choices[question]
        const why = concept && whyFilled(shop, said, concept)
        return why ? [{question, why, typed: said}] : []
      })[0]
    : undefined
  const asked = chosen(sentence)
  const all = param(params, 'all') === 'on'

  const products = fitting(shop, sentence)
  const guides = asked.length > 0 ? fittingGuides(shop, sentence) : shop.guides
  // With nothing asked for, one of each kind shows what there is better than an alphabet does.
  const shown =
    asked.length > 0 || all ? products : shop.collections.flatMap((one) => one.products.slice(0, 1))
  const shownGuides = asked.length > 0 || all ? guides : guides.slice(0, GUIDES_SHOWN)
  const offered = drops(shop, sentence)
  const terms = QUESTIONS.flatMap((question) => choices[question] ?? [])
  const scented = products.filter(contradictsItsList).length

  const named = (choice: Choice) =>
    choice === 'scent' ? 'no added scent' : words(choice, choices[choice])
  const without = (drop: readonly Choice[]) =>
    `Without ${listed(drop.map((choice, at) => `“${named(choice)}${at === drop.length - 1 ? ',' : ''}”`))}`

  const here = {
    path: '/',
    params: {
      ...sentenceParams(sentence),
      ...(open ? {open} : {}),
      ...(typed ? {find: typed} : {}),
      ...(filled ? {said} : {}),
      ...(all ? {all: 'on'} : {}),
    },
  }
  const data = sentenceJsonLd(
    {
      url: sentenceHref(sentence, PLAIN_VIEW),
      name: terms.length > 0 ? shortSentence(choices) : 'No added scent',
      about: terms,
    },
    shop,
    products,
    asked.length > 0 ? guides : [],
  )

  return (
    <Page
      view={view}
      here={here}
      data={data}
      lead={<Sentence shop={shop} sentence={sentence} open={open} view={view} />}
    >
      <Options
        shop={shop}
        sentence={sentence}
        view={view}
        open={open}
        typed={typed}
        filled={filled}
      />

      <section className="results" aria-labelledby="results">
        <div className="results-head">
          <div role="status">
            <h2 id="results">
              {asked.length === 0
                ? `${products.length} products to choose from`
                : products.length === 0
                  ? 'Nothing here is all of that'
                  : `${count(products.length, 'product')} ${products.length === 1 ? 'fits' : 'fit'}`}
            </h2>
          </div>
          {asked.length === 0 && !all && <p>One of each kind to start with.</p>}
          {asked.length > 0 && guides.length > 0 && (
            <p>
              <a href="#guides">And {count(guides.length, 'guide')}</a>
            </p>
          )}
          {unknown.length > 0 && (
            <p>
              This address asks for {listed(unknown.map((slug) => `“${slug}”`))}, which the shop
              doesn’t have, so that blank is empty.
            </p>
          )}
          {products.length > 0 && offered.length > 0 && (
            <ul className="drops" aria-label="Drop something, for more">
              {offered.map(({drop, count: left, sentence: next}) => (
                <li key={drop.join()}>
                  <Link href={sentenceHref(next, view)} scroll={false}>
                    {without(drop)} {left}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {products.length > 0 && terms.length > 0 && (
            <p className="results-note">
              Tags say what a product is mainly about.{' '}
              {choices.made && <>Others may have {words('made', choices.made)} in them too. </>}
              {terms.map((term, at) => (
                <span key={term.id}>
                  {at === 0 ? 'More about ' : at === terms.length - 1 ? ' and ' : ', '}
                  <Link href={viewHref(termPath(term), view)}>{term.label}</Link>
                </span>
              ))}
              .
            </p>
          )}
          {noScent && (
            <p className="results-note">
              No added scent is read from each ingredient list. Tools, such as razors, have nothing
              to say either way, so they’re left out.
            </p>
          )}
          {view.why && scented > 0 && (
            <p className="why-label is-wrong">
              {scented} of these {scented === 1 ? 'is' : 'are'} tagged Fragrance-Free and{' '}
              {scented === 1 ? 'lists' : 'list'} something scented. Each says what
            </p>
          )}
        </div>

        {products.length === 0 && (
          <div className="nothing">
            <p>Each part is here, but no one product has them all. Drop something:</p>
            <ul>
              {offered.map(({drop, count: left, sentence: next}) => (
                <li key={drop.join()}>
                  <Link href={sentenceHref(next, view)} scroll={false}>
                    {without(drop)}
                  </Link>{' '}
                  <span>{count(left, 'product')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {shown.length > 0 && (
          <ProductRows
            products={shown}
            view={view}
            why={(product) => reasons(product, sentence, true)}
          />
        )}
        {asked.length === 0 && !all && (
          <p className="more">
            <Link href={sentenceHref(sentence, view, {all: true})} scroll={false}>
              All {products.length} products and {guides.length} guides
            </Link>
          </p>
        )}
      </section>

      {guides.length > 0 && (
        <section className="results" aria-labelledby="guides">
          <div className="results-head">
            <h2 id="guides">
              {asked.length > 0
                ? `${count(guides.length, 'guide')} on it`
                : `${guides.length} guides to read`}
            </h2>
            {asked.length > 0 && (choices.step || noScent) && (
              <p>
                Guides have no {choices.step ? 'routine step' : 'ingredient list'}, so these fit the
                rest of the sentence.
              </p>
            )}
          </div>
          <GuideRows
            guides={shownGuides}
            view={view}
            why={(guide) => reasons(guide, sentence, false)}
          />
        </section>
      )}

      <section className="by-type" aria-labelledby="by-type">
        <h2 id="by-type">Or look by type</h2>
        <ul>
          {shop.collections.map((collection) => (
            <li key={collection.id}>
              <Link href={viewHref(collectionPath(collection), view)}>
                <Drawing kind={collection.kind} />
                <span>
                  {collection.title} <span className="count">{collection.products.length}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {view.why && (
          <p className="why-label">
            {settings.name}’s own collections, by Shopify’s product type. No tags are used
          </p>
        )}
      </section>
      <Behind view={view} shop={shop} terms={terms} data={data} />
    </Page>
  )
}
