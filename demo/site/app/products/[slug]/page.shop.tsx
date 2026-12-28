import {PortableText, type PortableTextBlock} from '@portabletext/react'
import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'

import {About, Judging} from '../../../components/shop/About.tsx'
import {Drawing} from '../../../components/shop/Drawing.tsx'
import {collectionPath, productPath} from '../../../components/shop/links.ts'
import {Behind, Page} from '../../../components/shop/Page.tsx'
import {Contradiction, GuideRows, money, ProductRows} from '../../../components/shop/Rows.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {guidesBeside, nextStep} from '../../../lib/alongside.ts'
import {editAttribute} from '../../../lib/edit.ts'
import type {Scent} from '../../../lib/scents.ts'
import {productJsonLd} from '../../../lib/shop-jsonld.ts'
import {allTags, compareShopTags} from '../../../lib/shop.ts'
import {PLAIN_VIEW, readView, viewHref, type SearchParams} from '../../../lib/view.ts'
import {listed} from '../../../lib/words-for.ts'
import {words} from '../../../lib/wording.ts'
import {getBothShops, getEditing, getShop, settings} from '../../shop-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const product = (await getShop(PLAIN_VIEW)).product(await slugIn(params))
  return {title: product?.title ?? 'No page here', description: product?.description}
}

const sentenceCase = (text: string) => text[0].toUpperCase() + text.slice(1)

/** What its list says about scent. A tool has nothing to say. */
const scentSays = (scent: Scent): string | undefined =>
  ({
    'none added': 'None added',
    added: scent.is === 'added' ? sentenceCase(listed(scent.by)) : '',
    unknown: 'The list doesn’t say',
    'a tool': undefined,
  })[scent.is]

export default async function ProductPage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const shop = await getShop(view)
  const slug = await slugIn(params)
  const product = shop.product(slug)
  if (!product) notFound()

  const path = productPath(product)
  const data = productJsonLd(product, shop)
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, product.id, settings.types.product)
  const collection = shop.collections.find(({kind}) => kind === product.kind)
  const next = nextStep(shop, product)
  const {byHand, byTags} = guidesBeside(shop, product)
  const both = view.judge ? await getBothShops() : undefined
  const comparison =
    both && compareShopTags(both.reviewed.product(slug)!, both.autotag.product(slug)!)
  const scent = scentSays(product.scent)

  return (
    <Page view={view} here={{path}} data={data}>
      <article>
        <header className="product-head">
          <div>
            <p className="title-kind">
              {collection ? (
                <Link href={viewHref(collectionPath(collection), view)}>{product.kind}</Link>
              ) : (
                product.kind
              )}
            </p>
            <h1 data-sanity={edit('store.title')}>{product.title}</h1>
            <p className="lead" data-sanity={edit('shortDescription')}>
              {product.description}
            </p>
            {product.sizes ? (
              <ul className="prices" aria-label={product.sizes.by}>
                {product.sizes.list.map(({title, price}) => (
                  <li key={title}>
                    {title} <strong>{money(price)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="prices">
                <strong>{money(product.price)}</strong>
              </p>
            )}
          </div>
          <Drawing kind={product.kind} />
        </header>

        <About one={product} shop={shop} view={view} edit={edit} />
        {view.why && product.scent.is === 'added' && (
          <Contradiction product={product} view={view} />
        )}
        {comparison && <Judging comparison={comparison} questionOf={shop.questionOf} view={view} />}

        <div className="product-body">
          {product.body.length > 0 && (
            <div className="prose" data-sanity={edit('body')}>
              <PortableText value={product.body as PortableTextBlock[]} />
            </div>
          )}
          <section className="facts" aria-labelledby="facts">
            <h2 id="facts">What’s in it</h2>
            <dl>
              {product.ingredients && (
                <div data-sanity={edit('ingredientList')}>
                  <dt>Every ingredient</dt>
                  <dd>{product.ingredients}</dd>
                </div>
              )}
              {scent && (
                <div>
                  <dt>Scented ingredients</dt>
                  <dd>{scent}</dd>
                </div>
              )}
              <div data-sanity={edit('certifications')}>
                <dt>Certified</dt>
                <dd>
                  {product.certifications.length > 0
                    ? sentenceCase(
                        listed(
                          product.certifications.map((one) =>
                            one.replace(/^Certified /, '').toLowerCase(),
                          ),
                        ),
                      )
                    : 'No certifications listed'}
                </dd>
              </div>
            </dl>
            <WhyLabel view={view}>
              Facts, filled in by hand and never tagged. The scented ones are picked out of it by a
              written list
            </WhyLabel>
          </section>
        </div>
      </article>

      {next && (
        <section className="results" aria-labelledby="next">
          <div className="results-head">
            <h2 id="next">
              {next.direction === 'next' ? 'Next' : 'Before it'}, for {words('help', next.concern)}:{' '}
              {next.step.label.toLowerCase()}
            </h2>
          </div>
          <ProductRows
            products={next.products}
            view={view}
            why={() =>
              `Tagged ${next.concern.label} too, and its type and step come ${
                next.direction === 'next' ? 'after' : 'before'
              } this one’s in the shop’s ${next.place} routine`
            }
          />
        </section>
      )}
      {byHand.length > 0 && (
        <section className="results" aria-labelledby="by-hand">
          <div className="results-head">
            <h2 id="by-hand">
              {byHand.length === 1 ? 'A guide' : 'Guides'} that mention
              {byHand.length === 1 ? 's' : ''} it
            </h2>
          </div>
          <GuideRows guides={byHand} view={view} why={() => 'Linked by hand, in the guide'} />
        </section>
      )}
      {byTags.length > 0 && (
        <section className="results" aria-labelledby="by-tags">
          <div className="results-head">
            <h2 id="by-tags">{byTags.length === 1 ? 'A guide' : 'Guides'} on the same things</h2>
            <p>{byTags.length === 1 ? 'It doesn’t' : 'These don’t'} mention it.</p>
          </div>
          <GuideRows
            guides={byTags.map(({guide}) => guide)}
            view={view}
            why={(guide) =>
              `Shares ${listed(byTags.find((one) => one.guide === guide)!.shared.map(({label}) => label))}, with no link by hand`
            }
          />
        </section>
      )}
      <Behind view={view} shop={shop} terms={allTags(product)} data={data} />
    </Page>
  )
}
