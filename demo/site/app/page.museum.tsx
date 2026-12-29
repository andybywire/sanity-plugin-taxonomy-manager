import {randomInt} from 'node:crypto'

import Link from 'next/link'
import {headers} from 'next/headers'
import {after} from 'next/server'

import {ExhibitionRow} from '../components/museum/ExhibitionRow.tsx'
import {Great} from '../components/museum/Great.tsx'
import {COLLECTION_PATH, EXHIBITIONS_PATH, PLAN_PATH} from '../components/museum/links.ts'
import {Mosaic} from '../components/museum/Mosaic.tsx'
import {Behind, ChosenBy, Find, Page} from '../components/museum/Page.tsx'
import {FloorPlan} from '../components/museum/Plan.tsx'
import {Wings} from '../components/museum/Wings.tsx'
import {WhyLabel} from '../components/Why.tsx'
import {planOf} from '../lib/building.ts'
import {greatWorks, picturesFor, roomThemes, shuffled} from '../lib/front.ts'
import {homeJsonLd} from '../lib/museum-jsonld.ts'
import {showing} from '../lib/museum.ts'
import {param, readView, viewHref, type SearchParams} from '../lib/view.ts'
import {getMuseum} from './museum-data.ts'
import {warm} from './warm.ts'

type Props = {searchParams: Promise<SearchParams>}

/** How much of the collection to show here. The rest is on its own page. */
const SOME = 28

export default async function Home({searchParams}: Props) {
  const params = await searchParams
  const view = readView(params)
  const museum = await getMuseum(view)
  const {vocabulary, works, exhibitions} = museum

  // A different one each visit, unless the address names it.
  const greats = greatWorks(museum)
  const named = greats.findIndex(({work}) => work.slug === param(params, 'work'))
  const at = named < 0 && greats.length > 0 ? randomInt(greats.length) : named
  const shown = greats[at]
  const open = vocabulary.tops.find(({slug}) => slug === param(params, 'wing'))

  // Whatever is on the page once isn't on it again.
  const taken = new Set(shown ? [shown.work] : [])
  const today = new Date().toISOString().slice(0, 10)
  const now = exhibitions.filter((one) => showing(one, today) === 'now')
  const pictures = picturesFor(museum, [...vocabulary.tops, ...roomThemes(museum)], taken)
  const used = new Set([...taken, ...pictures.values(), ...now.flatMap((one) => one.works)])
  const mosaic = shuffled(works.filter((work) => !used.has(work))).slice(0, SOME)

  // Once the page has gone out, the wings' own pictures are made ready.
  const host = (await headers()).get('host') ?? ''
  after(() =>
    warm(
      host,
      [...pictures].flatMap(([, {picture}]) =>
        picture ? [{...picture, drawn: {phone: 180, wide: 280}}] : [],
      ),
    ),
  )

  const kept: Record<string, string> = shown ? {work: shown.work.slug} : {}
  const data = homeJsonLd(vocabulary)
  return (
    <Page
      view={view}
      here={{path: '/', params: {...kept, ...(open ? {wing: open.slug} : {})}}}
      data={data}
    >
      {shown && (
        <Great
          {...shown}
          great={shown.great}
          next={greats[(at + 1) % greats.length].work}
          museum={museum}
          view={view}
        />
      )}
      <div className="ask">
        <h2>What do you want to see?</h2>
        <Find view={view} />
      </div>
      <Wings
        museum={museum}
        pictures={pictures}
        open={open}
        view={view}
        kept={kept}
        moving={shown?.work.themes ?? []}
      />
      <div className="wings-note">
        <ChosenBy view={view} />
        <WhyLabel view={view}>
          The vocabulary’s {vocabulary.tops.length} top themes, with how many works are in each
        </WhyLabel>
      </div>

      <section className="whole" aria-labelledby="whole">
        <h2 id="whole">
          <Link href={viewHref(COLLECTION_PATH, view)}>
            The whole collection, {works.length.toLocaleString('en-US')} works
          </Link>
        </h2>
        <Mosaic works={mosaic} view={view} />
      </section>

      {now.length > 0 && (
        <section className="exhibitions" aria-labelledby="now">
          <h2 id="now">On now</h2>
          <WhyLabel view={view}>Exhibitions open today, by their dates</WhyLabel>
          <ul>
            {now.map((exhibition) => (
              <ExhibitionRow
                key={exhibition.id}
                exhibition={exhibition}
                view={view}
                without={[...taken, ...pictures.values()]}
              />
            ))}
          </ul>
          <p>
            <Link href={viewHref(EXHIBITIONS_PATH, view)}>
              All {exhibitions.length} exhibitions
            </Link>
          </p>
        </section>
      )}

      <section className="to-plan" aria-labelledby="to-plan">
        <Link href={viewHref(PLAN_PATH, view)}>
          <FloorPlan plan={planOf(museum)} />
          <h2 id="to-plan">Floor plan</h2>
          <p>All {vocabulary.concepts.length} themes as rooms, each as large as what’s in it.</p>
        </Link>
      </section>
      <Behind view={view} vocabulary={vocabulary} themes={open ? [open] : []} data={data} />
    </Page>
  )
}
