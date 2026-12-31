import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import type {CSSProperties} from 'react'

import {itemPath, mapPath, nodePath} from '../../../../components/catalog/links.ts'
import {Legend, Map, MapList} from '../../../../components/catalog/Map.tsx'
import {Behind, Page} from '../../../../components/catalog/Page.tsx'
import {branches} from '../../../../lib/branch.ts'
import type {Catalog} from '../../../../lib/catalog.ts'
import {mapJsonLd} from '../../../../lib/catalog-jsonld.ts'
import {mapAroundItem, mapAroundSubject} from '../../../../lib/connections.ts'
import {PLAIN_VIEW, readView, viewHref, type SearchParams} from '../../../../lib/view.ts'
import {KINDS} from '../../../../settings.ts'
import {getCatalog, settings} from '../../../catalog-data.ts'

type Props = {
  params: Promise<{kind: string; slug: string}>
  searchParams: Promise<SearchParams>
}

const findMap = async (params: Props['params'], catalog: Catalog) => {
  const {kind, slug: raw} = await params
  const slug = decodeURIComponent(raw)
  if (kind === 'subject') {
    const concept = catalog.vocabulary.bySlug.get(slug)
    return concept && mapAroundSubject(catalog, concept)
  }
  const known = KINDS.find((one) => one === kind)
  const item = known && catalog.find(known, slug)
  return item && mapAroundItem(catalog, item)
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const map = await findMap(params, await getCatalog(PLAIN_VIEW))
  return {title: map ? `Connections: ${map.focus.label}` : 'No page here', description: map?.claim}
}

export default async function ConnectionsPage({params, searchParams}: Props) {
  const view = readView(await searchParams)
  const catalog = await getCatalog(view)
  const map = await findMap(params, catalog)
  if (!map) notFound()

  const {focus, around, claim, groups} = map
  const path = mapPath(focus)
  const data = mapJsonLd(map, catalog, settings, path, itemPath)
  const subjects = [focus, ...groups.flatMap(({nodes}) => nodes)].flatMap(
    ({concept}) => concept ?? [],
  )
  const longest = Math.max(...focus.label.split(/[\s-]/).map((word) => word.length))

  return (
    <Page view={view} here={{path}} data={data}>
      <header className="title-block is-map">
        <p className="title-kind">Connections</p>
        <h1 style={{'--longest': longest} as CSSProperties}>
          <Link href={viewHref(nodePath(focus), view)}>{focus.label}</Link>
        </h1>
        <p className="claim">{claim}</p>
      </header>
      <section className="map-section" aria-labelledby="map">
        <div className="map-bar">
          <h2 id="map">Map</h2>
          <Legend around={around} />
          <p>
            <a href="#list">Read it as a list</a>
          </p>
        </div>
        <Map map={map} view={view} />
      </section>
      <section className="map-list-section" id="list" aria-labelledby="list-title">
        <div className="map-list-head">
          <h2 id="list-title">As a list</h2>
          <p>
            {around === 'item'
              ? 'Something is “joined by subject alone” when no list links the two, directly or through one other item. '
              : 'Every program, course and person here is tagged with the subject, or with a narrower one. Some are linked by hand as well. '}
            Choose a name to see what’s around it.
          </p>
          {!view.why && (
            <p>
              <Link href={`${viewHref(path, {...view, why: true})}#data`}>
                Show these connections as JSON-LD
              </Link>
            </p>
          )}
        </div>
        <MapList map={map} view={view} />
      </section>
      <Behind
        view={view}
        treeTitle="Where these subjects sit in the vocabulary"
        tree={branches(catalog.vocabulary, subjects, {beneath: false})}
        data={data}
        about={subjects}
      />
    </Page>
  )
}
