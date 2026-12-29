import type {Metadata} from 'next'

import {ExhibitionRow} from '../../components/museum/ExhibitionRow.tsx'
import {EXHIBITIONS_PATH} from '../../components/museum/links.ts'
import {Behind, Page} from '../../components/museum/Page.tsx'
import {WhyLabel} from '../../components/Why.tsx'
import {exhibitionsJsonLd} from '../../lib/museum-jsonld.ts'
import {showing} from '../../lib/museum.ts'
import {readView, type SearchParams} from '../../lib/view.ts'
import {getMuseum} from '../museum-data.ts'

export const metadata: Metadata = {title: 'Exhibitions'}

export default async function ExhibitionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const view = readView(await searchParams)
  const {exhibitions, vocabulary} = await getMuseum(view)
  const today = new Date().toISOString().slice(0, 10)
  const data = exhibitionsJsonLd(exhibitions)
  return (
    <Page view={view} here={{path: EXHIBITIONS_PATH}} data={data}>
      <header className="plain">
        <h1 className="title">Exhibitions</h1>
        <p className="lead">Each one’s works were picked by hand, and an AI wrote the text.</p>
      </header>
      {(
        [
          ['now', 'On now'],
          ['coming', 'Coming'],
          ['past', 'Past'],
        ] as const
      ).map(([when, name]) => {
        const list = exhibitions.filter((one) => showing(one, today) === when)
        return (
          list.length > 0 && (
            <section key={when} className="exhibitions" aria-labelledby={when}>
              <h2 id={when}>{name}</h2>
              <WhyLabel view={view}>By their dates, which are facts</WhyLabel>
              <ul>
                {(when === 'past' ? list.toReversed() : list).map((exhibition) => (
                  <ExhibitionRow key={exhibition.id} exhibition={exhibition} view={view} />
                ))}
              </ul>
            </section>
          )
        )
      })}
      <Behind view={view} vocabulary={vocabulary} themes={[]} data={data} />
    </Page>
  )
}
