import type {Metadata} from 'next'
import Link from 'next/link'

import {guidePath, PHOTOGRAPHS_PATH} from '../../components/travel/links.ts'
import {Behind, Page} from '../../components/travel/Page.tsx'
import {Credit, Picture} from '../../components/travel/Picture.tsx'
import {photographsJsonLd} from '../../lib/travel-jsonld.ts'
import {readView, viewHref, type SearchParams} from '../../lib/view.ts'
import {getTravel} from '../travel-data.ts'

export const metadata: Metadata = {title: 'Photographs'}

export default async function PhotographsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const view = readView(await searchParams)
  const travel = await getTravel(view)
  const data = photographsJsonLd(travel.guides)
  const without = travel.guides.filter(({photo}) => !photo)
  return (
    <Page view={view} here={{path: PHOTOGRAPHS_PATH}} data={data}>
      <header className="title">
        <h1>Photographs</h1>
        <p className="lead">
          Each is by the person named, under the license named, and is cropped to fit where it’s
          shown. A license links to what it lets you do, and a name to where the photograph came
          from.
        </p>
      </header>
      <ul className="photographs">
        {travel.guides.map((guide) => {
          const {photo} = guide
          return (
            photo && (
              <li key={guide.id}>
                <Picture
                  photo={photo}
                  size={{
                    sizes: '(width < 700px) 100vw, (width < 1000px) 50vw, 33vw',
                    range: [270, 1300],
                  }}
                />
                <h2>
                  <Link href={viewHref(guidePath(guide), view)}>{guide.title}</Link>
                </h2>
                <p>
                  <Credit photo={photo} />
                </p>
              </li>
            )
          )
        })}
      </ul>
      {without.length > 0 && (
        <p className="nothing">
          {without.map((guide, at) => (
            <span key={guide.id}>
              {at > 0 && ' and '}
              <Link href={viewHref(guidePath(guide), view)}>{guide.title}</Link>
            </span>
          ))}{' '}
          {without.length === 1 ? 'has' : 'have'} no photograph.
        </p>
      )}
      <Behind view={view} travel={travel} terms={[]} data={data} />
    </Page>
  )
}
