import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'

import {sentenceHref, termPath} from '../../../components/shop/links.ts'
import {Behind, Page, REVIEW_CASE} from '../../../components/shop/Page.tsx'
import {GuideRows, ProductRows} from '../../../components/shop/Rows.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {byStep} from '../../../lib/alongside.ts'
import {editAttribute} from '../../../lib/edit.ts'
import {contradictsItsList} from '../../../lib/scents.ts'
import {fitting, fittingGuides, type Sentence} from '../../../lib/sentence.ts'
import {termJsonLd} from '../../../lib/shop-jsonld.ts'
import {tagFor, type Shop, type Tagged} from '../../../lib/shop.ts'
import {PLAIN_VIEW, readView, viewHref, type SearchParams} from '../../../lib/view.ts'
import type {Concept} from '../../../lib/vocabulary.ts'
import {count, listed} from '../../../lib/words-for.ts'
import {OPENING, withLead, words} from '../../../lib/wording.ts'
import {getBothShops, getEditing, getShop, settings} from '../../shop-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const find = async (params: Props['params'], {vocabulary}: Shop) =>
  vocabulary.bySlug.get(decodeURIComponent((await params).slug))

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const concept = await find(params, await getShop(PLAIN_VIEW))
  return {title: concept?.label ?? 'No page here', description: concept?.definition}
}

export default async function TermPage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const shop = await getShop(view)
  const concept = await find(params, shop)
  if (!concept) notFound()

  const question = shop.questionOf(concept)
  const sentence: Sentence = {choices: {[question]: concept}, noScent: false}
  const products = fitting(shop, sentence)
  // A routine step is on products only.
  const guides = fittingGuides(shop, sentence)
  const data = termJsonLd(concept, shop, products, guides)
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, concept.id, 'skosConcept')
  const whose = view.tags === 'autotag' ? ' by AutoTag' : ''
  const why = (one: Tagged) => {
    const tag = tagFor(one, question, concept)
    return tag === concept
      ? `Tagged ${concept.label}${whose}`
      : `Tagged ${tag?.label}${whose}, which is under ${concept.label}`
  }
  const ways: [string, Concept[], string][] = [
    ['Broader', concept.broader, `The vocabulary places ${concept.label} under it`],
    ['Narrower', concept.narrower, `Placed under ${concept.label} in the vocabulary`],
    ['Related', concept.related, 'Marked as related, within a vocabulary or across them'],
  ]
  const {reviewed, autotag} = await getBothShops()
  const isScentFree = concept.slug === settings.scentFree
  const given = isScentFree ? fitting(autotag, sentence) : []

  return (
    <Page view={view} here={{path: termPath(concept)}} data={data}>
      <header className="title">
        <p className="title-kind">{settings.questions[question].name}</p>
        <h1 data-sanity={edit('prefLabel')}>{concept.label}</h1>
        {concept.altLabels.length > 0 && (
          <p className="also" data-sanity={edit('altLabel')}>
            Also called {listed(concept.altLabels)}
          </p>
        )}
        <p className="lead" data-sanity={edit('definition')}>
          {concept.definition}
        </p>
        <WhyLabel view={view}>
          The vocabulary’s own words, from {shop.answers[question].scheme.title}
        </WhyLabel>
      </header>

      <section className="about" aria-label="In the sentence">
        <p className="about-sentence">
          {OPENING} {withLead(question, concept)}.
        </p>
        <p className="about-more">
          {products.length > 0 ? (
            <Link href={sentenceHref(sentence, view)}>
              {count(products.length, 'product')} {products.length === 1 ? 'fits' : 'fit'}. Finish
              the sentence
            </Link>
          ) : (
            'Nothing is tagged with it yet.'
          )}
        </p>
      </section>

      {ways.some(([, concepts]) => concepts.length > 0) && (
        <nav className="ways" aria-label="Other terms">
          {ways.map(
            ([name, concepts, reason]) =>
              concepts.length > 0 && (
                <div
                  key={name}
                  data-sanity={name === 'Narrower' ? undefined : edit(name.toLowerCase())}
                >
                  <h2>{name}</h2>
                  <ul>
                    {concepts.map((other) => (
                      <li key={other.id}>
                        <Link href={viewHref(termPath(other), view)}>{other.label}</Link>
                        {shop.questionOf(other) !== question && (
                          <span>
                            {settings.questions[shop.questionOf(other)].name.toLowerCase()}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <WhyLabel view={view}>{reason}</WhyLabel>
                </div>
              ),
          )}
        </nav>
      )}

      {view.why && isScentFree && (
        <aside className="review-case" aria-labelledby="review-case">
          <h2 id="review-case">The best case for reviewing tags</h2>
          <p>
            AutoTag gave {concept.label} to {given.length} products, and{' '}
            {given.filter(contradictsItsList).length} of them list something scented. A term defined
            by what’s missing gets matched on the thing itself. The review left it on{' '}
            {fitting(reviewed, sentence).length}, and{' '}
            {fitting(reviewed, sentence).filter(contradictsItsList).length || 'none'} of those list
            a scent.
          </p>
          <p>
            <Link href={REVIEW_CASE}>See each one beside what it lists</Link>
          </p>
        </aside>
      )}

      {byStep(shop, products).map(({step, products: group}) => (
        <section
          className="results"
          key={step?.id ?? 'none'}
          aria-labelledby={`step-${step?.slug ?? 'none'}`}
        >
          <div className="results-head">
            <h2 id={`step-${step?.slug ?? 'none'}`}>
              {step ? `To ${words('step', step)}` : 'With no routine step'}{' '}
              <span className="count">{group.length}</span>
            </h2>
          </div>
          <ProductRows products={group} view={view} why={why} />
        </section>
      ))}
      {guides.length > 0 && (
        <section className="results" aria-labelledby="guides">
          <div className="results-head">
            <h2 id="guides">
              Guides <span className="count">{guides.length}</span>
            </h2>
          </div>
          <GuideRows guides={guides} view={view} why={why} />
        </section>
      )}
      <Behind view={view} shop={shop} terms={[concept]} beneath data={data} />
    </Page>
  )
}
