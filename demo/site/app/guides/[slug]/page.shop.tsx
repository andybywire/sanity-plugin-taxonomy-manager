import {PortableText, type PortableTextBlock} from '@portabletext/react'
import type {Metadata} from 'next'
import {notFound} from 'next/navigation'

import {Judging, TagList} from '../../../components/shop/About.tsx'
import {guidePath} from '../../../components/shop/links.ts'
import {Behind, Page} from '../../../components/shop/Page.tsx'
import {ProductRows} from '../../../components/shop/Rows.tsx'
import {editAttribute} from '../../../lib/edit.ts'
import {guideJsonLd} from '../../../lib/shop-jsonld.ts'
import {allTags, compareShopTags} from '../../../lib/shop.ts'
import {PLAIN_VIEW, readView, type SearchParams} from '../../../lib/view.ts'
import {getBothShops, getEditing, getShop, settings} from '../../shop-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const guide = (await getShop(PLAIN_VIEW)).guide(await slugIn(params))
  return {title: guide?.title ?? 'No page here', description: guide?.description}
}

/** "February 17, 2026", whatever time zone the server is in. */
const inWords = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {dateStyle: 'long', timeZone: 'UTC'})

export default async function GuidePage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const shop = await getShop(view)
  const slug = await slugIn(params)
  const guide = shop.guide(slug)
  if (!guide) notFound()

  const data = guideJsonLd(guide, shop)
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, guide.id, settings.types.guide)
  const both = view.judge ? await getBothShops() : undefined
  const comparison = both && compareShopTags(both.reviewed.guide(slug)!, both.autotag.guide(slug)!)

  return (
    <Page view={view} here={{path: guidePath(guide)}} data={data}>
      <article>
        <header className="title">
          <p className="title-kind">
            Guide{guide.publishedOn && <>, {inWords(guide.publishedOn)}</>}
          </p>
          <h1 data-sanity={edit('title')}>{guide.title}</h1>
          <p className="lead" data-sanity={edit('shortDescription')}>
            {guide.description}
          </p>
        </header>
        <div className="guide-body">
          <div className="prose" data-sanity={edit('body')}>
            <PortableText value={guide.body as PortableTextBlock[]} />
          </div>
          <TagList one={guide} view={view} edit={edit} />
        </div>
        {comparison && <Judging comparison={comparison} questionOf={shop.questionOf} view={view} />}
      </article>
      {guide.products.length > 0 && (
        <section className="results" aria-labelledby="mentions">
          <div className="results-head">
            <h2 id="mentions">What it mentions</h2>
          </div>
          <div data-sanity={edit('products')}>
            <ProductRows
              products={guide.products}
              view={view}
              why={() => 'Linked by hand, in this guide'}
            />
          </div>
        </section>
      )}
      <Behind view={view} shop={shop} terms={allTags(guide)} data={data} />
    </Page>
  )
}
