import type {Metadata} from 'next'
import Link from 'next/link'

import {itemPath, mapPath} from '../../components/catalog/links.ts'
import {Behind, Page} from '../../components/catalog/Page.tsx'
import {Row} from '../../components/catalog/Rows.tsx'
import {listJsonLd} from '../../lib/catalog-jsonld.ts'
import {mapAroundItem, mapAroundSubject} from '../../lib/connections.ts'
import {readView, viewHref, type SearchParams} from '../../lib/view.ts'
import {getCatalog, settings} from '../catalog-data.ts'

export const metadata: Metadata = {title: 'Connections'}

export default async function Connections({searchParams}: {searchParams: Promise<SearchParams>}) {
  const view = readView(await searchParams)
  const catalog = await getCatalog(view)
  const {vocabulary} = catalog
  const data = listJsonLd(
    'CollectionPage',
    {name: 'Connections', url: '/connections', path: itemPath},
    vocabulary,
  )
  const maps = settings.tryMaps.flatMap(({kind, slug}) => {
    if (kind === 'subject') {
      const concept = vocabulary.bySlug.get(slug)
      return concept ? [mapAroundSubject(catalog, concept)] : []
    }
    const item = catalog.find(kind, slug)
    return item ? [mapAroundItem(catalog, item)] : []
  })
  return (
    <Page view={view} here={{path: '/connections'}} data={data}>
      <header className="title-block">
        <h1>Connections</h1>
        <p className="lead">
          Programs list their courses, and courses their instructors. Someone made those links by
          hand. The rest meet only through the subjects they’re tagged with.
        </p>
      </header>
      <Row name="Start here" id="start">
        <ul className="claims">
          {maps.map(({focus, claim}) => (
            <li key={focus.id}>
              <p>{claim}</p>
              <Link href={viewHref(mapPath(focus), view)}>Map around {focus.label}</Link>
            </li>
          ))}
        </ul>
      </Row>
      <Row name="Around a subject" id="subjects">
        <ul className="columns-list">
          {vocabulary.concepts.map((concept) => (
            <li key={concept.id}>
              <Link href={viewHref(mapPath({kind: 'subject', slug: concept.slug}), view)}>
                {concept.label}
              </Link>
            </li>
          ))}
        </ul>
      </Row>
      <Behind view={view} treeTitle="" tree={[]} data={data} />
    </Page>
  )
}
