import type {Metadata} from 'next'
import {notFound} from 'next/navigation'

import {Drawing} from '../../../components/shop/Drawing.tsx'
import {collectionPath} from '../../../components/shop/links.ts'
import {Behind, Page} from '../../../components/shop/Page.tsx'
import {ProductRows} from '../../../components/shop/Rows.tsx'
import {editAttribute} from '../../../lib/edit.ts'
import {collectionJsonLd} from '../../../lib/shop-jsonld.ts'
import {PLAIN_VIEW, readView, type SearchParams} from '../../../lib/view.ts'
import {getEditing, getShop, settings} from '../../shop-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const collection = (await getShop(PLAIN_VIEW)).collection(await slugIn(params))
  return {title: collection?.title ?? 'No page here', description: collection?.description}
}

export default async function CollectionPage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const shop = await getShop(view)
  const collection = shop.collection(await slugIn(params))
  if (!collection) notFound()

  const data = collectionJsonLd(collection)
  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, collection.id, settings.types.collection)
  return (
    <Page view={view} here={{path: collectionPath(collection)}} data={data}>
      <header className="product-head">
        <div>
          <p className="title-kind">{collection.products.length} products, by type</p>
          <h1 data-sanity={edit('store.title')}>{collection.title}</h1>
          <p className="lead" data-sanity={edit('store.descriptionHtml')}>
            {collection.description}
          </p>
        </div>
        <Drawing kind={collection.kind} />
      </header>
      <section className="results" aria-label={collection.title}>
        <ProductRows
          products={collection.products}
          view={view}
          level={2}
          why={({kind}) => `Its product type is ${kind}, set in Shopify. Not a tag`}
        />
      </section>
      <Behind view={view} shop={shop} terms={[]} data={data} />
    </Page>
  )
}
