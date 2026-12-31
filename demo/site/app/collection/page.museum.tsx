import type {Metadata} from 'next'
import Link from 'next/link'

import {COLLECTION_PATH, workPath} from '../../components/museum/links.ts'
import {More} from '../../components/museum/More.tsx'
import {Mosaic} from '../../components/museum/Mosaic.tsx'
import {Behind, ChosenBy, Page} from '../../components/museum/Page.tsx'
import {WhyLabel} from '../../components/Why.tsx'
import {greatWorks, shuffled} from '../../lib/front.ts'
import {collectionJsonLd} from '../../lib/museum-jsonld.ts'
import {param, readView, viewHref, type SearchParams} from '../../lib/view.ts'
import {getMuseum} from '../museum-data.ts'

export const metadata: Metadata = {title: 'The whole collection'}

/** How many are hung at a time. */
const BATCH = 90

export default async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const view = readView(params)
  const museum = await getMuseum(view)
  const {vocabulary, within} = museum
  const wing = vocabulary.tops.find(({slug}) => slug === param(params, 'wing'))
  const works = wing ? within(wing) : museum.works
  // Those picked to open the front door open this too.
  const great = new Set(greatWorks(museum).map(({work}) => work))
  const mixed = shuffled(works)
  const pictured = [
    ...mixed.filter((work) => great.has(work)),
    ...mixed.filter((work) => !great.has(work)),
  ]
  const without = works.filter(({picture}) => !picture)

  const show = Math.max(BATCH, Math.min(pictured.length, Number(param(params, 'show')) || BATCH))
  const shown = pictured.slice(0, show)
  const next = Math.min(pictured.length, show + BATCH)
  const kept: Record<string, string> = wing ? {wing: wing.slug} : {}
  const data = collectionJsonLd(works.length, shown)
  return (
    <Page
      view={view}
      here={{
        path: COLLECTION_PATH,
        params: {...kept, ...(show > BATCH ? {show: String(show)} : {})},
      }}
      data={data}
    >
      <header className="collection-head">
        <h1>
          {wing ? wing.label : 'The whole collection'}, {works.length.toLocaleString('en-US')} works
        </h1>
        <nav aria-label="Show only">
          {[undefined, ...vocabulary.tops].map((one) => (
            <Link
              key={one?.id ?? 'all'}
              href={viewHref(COLLECTION_PATH, view, one ? {wing: one.slug} : {})}
              aria-current={one === wing ? 'true' : undefined}
              prefetch={false}
            >
              {one?.label ?? 'Everything'}
            </Link>
          ))}
        </nav>
        <ChosenBy view={view} />
        <WhyLabel view={view}>
          {wing
            ? `Works tagged with ${wing.label}, or a theme beneath it, in no order`
            : 'Every work, with a theme or without, in no order'}
        </WhyLabel>
      </header>
      <Mosaic works={shown} view={view} />
      {shown.length < pictured.length ? (
        <More href={viewHref(COLLECTION_PATH, view, {...kept, show: String(next)})}>
          Show {next - shown.length} more of {pictured.length.toLocaleString('en-US')}
        </More>
      ) : (
        without.length > 0 && (
          <p className="plain">
            With no picture:{' '}
            {without.map((work, at) => (
              <span key={work.id}>
                {at > 0 && ', '}
                <Link href={viewHref(workPath(work), view)}>{work.title}</Link>
                {work.by && ` (${work.by})`}
              </span>
            ))}
            .
          </p>
        )
      )}
      <Behind view={view} vocabulary={vocabulary} themes={wing ? [wing] : []} data={data} />
    </Page>
  )
}
