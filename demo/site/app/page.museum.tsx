import Link from 'next/link'
import {redirect} from 'next/navigation'

import {ExhibitionRow} from '../components/museum/ExhibitionRow.tsx'
import {EXHIBITIONS_PATH, onlyPath, roomPath} from '../components/museum/links.ts'
import {Offers} from '../components/museum/Offers.tsx'
import {Behind, ChosenBy, Page} from '../components/museum/Page.tsx'
import {Plan} from '../components/museum/Plan.tsx'
import {WhyLabel} from '../components/Why.tsx'
import {PLAN_WIDTHS, planOf} from '../lib/building.ts'
import {findInMuseum} from '../lib/museum-find.ts'
import {planJsonLd} from '../lib/museum-jsonld.ts'
import {changes, showing, themed, type Museum} from '../lib/museum.ts'
import {param, readView, viewHref, type SearchParams} from '../lib/view.ts'
import type {Concept} from '../lib/vocabulary.ts'
import {getBothMuseums, getMuseum, settings} from './museum-data.ts'

type Props = {searchParams: Promise<SearchParams>}

const percent = (share: number) =>
  share > 0 && share < 0.005 ? 'under 1%' : `${Math.round(share * 100)}%`

/** A theme's share of the works that have any, in as few letters as a room has space for. */
const short = (museum: Museum, theme: Concept) => {
  const share = museum.within(theme).length / Math.max(1, themed(museum))
  return share > 0 && share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`
}

export default async function PlanPage({searchParams}: Props) {
  const params = await searchParams
  const view = readView(params)
  const museum = await getMuseum(view)
  const {vocabulary, works, exhibitions, within} = museum

  const typed = param(params, 'find').trim().slice(0, 80)
  const offers = typed ? findInMuseum(museum, typed, settings) : undefined
  // Enter, or Find. The one thing it can mean is opened.
  if (offers && param(params, 'go') === 'on')
    redirect(
      viewHref(offers.only ? onlyPath(offers.only) : '/', view, offers.only ? {} : {find: typed}),
    )

  const isAutoTag = view.tags === 'autotag'
  const {reviewed, autotag} = await getBothMuseums()
  const plan = planOf(
    museum,
    isAutoTag ? (theme) => `${short(reviewed, theme)} to ${short(autotag, theme)}` : undefined,
  )
  const trueFrom = Math.max(...PLAN_WIDTHS.map((width) => plan.buildings[width].trueFrom))
  const placed = themed(museum)
  const isClosed = vocabulary.concepts.some((theme) => within(theme).length === 0)
  const moved = isAutoTag ? changes(reviewed, autotag) : []
  const today = new Date().toISOString().slice(0, 10)
  const now = exhibitions.filter((one) => showing(one, today) === 'now')
  const data = planJsonLd(vocabulary)
  const here = {
    path: '/',
    params: {
      ...(typed ? {find: typed} : {}),
      ...(param(params, 'all') === 'on' ? {all: 'on'} : {}),
    },
  }

  return (
    <Page view={view} here={here} data={data} typed={typed}>
      {offers && (
        <Offers
          offers={offers}
          museum={museum}
          typed={typed}
          all={param(params, 'all') === 'on'}
          view={view}
        />
      )}
      <section className="plan" aria-labelledby="plan">
        <div className="plan-says">
          <h2 id="plan">{settings.welcome}</h2>
          <p>Go in by any name. A larger room has more in it.</p>
        </div>
        <Plan plan={plan} view={view} lit={offers?.themes.map(({theme}) => theme)} />
        <div className="key">
          <p>
            <strong>The number is the works in a room,</strong> with those in the rooms inside it. A
            work with two themes is in two rooms. Floors are drawn to the works in them, but one
            with fewer than {trueFrom} can be larger than it should be, so that its name fits, and
            so can a room with small rooms inside it.
          </p>
          <p>
            {placed < works.length ? (
              <>
                <strong>
                  {placed.toLocaleString('en-US')} of the {works.length.toLocaleString('en-US')}{' '}
                  works have a theme.
                </strong>{' '}
                The rest are in no room, and can be found by title or place.
              </>
            ) : (
              <strong>All {works.length.toLocaleString('en-US')} works have a theme.</strong>
            )}
            {isClosed && ' A dark room with no door is closed: no work has its theme.'}
          </p>
          <ChosenBy view={view} />
        </div>
        <WhyLabel view={view}>
          {isAutoTag
            ? 'A theme’s share of the works that have any, by the review and then by AutoTag'
            : `The vocabulary itself: ${vocabulary.concepts.length} themes, in three levels`}
        </WhyLabel>
      </section>

      {isAutoTag && (
        <section className="changes" aria-labelledby="changes">
          <h2 id="changes">What grew, and what shrank</h2>
          <p>
            A theme’s share of the works that have any, by the review and then by AutoTag. Shares,
            since the review covers {themed(reviewed).toLocaleString('en-US')} works and AutoTag{' '}
            {themed(autotag).toLocaleString('en-US')}.
          </p>
          <div>
            {(
              [
                ['Grew most', moved.filter(({was, is}) => is > was)],
                ['Shrank most', moved.filter(({was, is}) => is < was)],
              ] as const
            ).map(([name, list]) => (
              <table key={name}>
                <caption>{name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Theme</th>
                    <th scope="col">Review</th>
                    <th scope="col">AutoTag</th>
                  </tr>
                </thead>
                <tbody>
                  {list.slice(0, 8).map(({theme, was, is}) => (
                    <tr key={theme.id}>
                      <th scope="row">
                        <Link href={viewHref(roomPath(theme), view)}>{theme.label}</Link>
                      </th>
                      <td>{percent(was)}</td>
                      <td>{percent(is)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </section>
      )}

      {now.length > 0 && (
        <section className="exhibitions" aria-labelledby="now">
          <h2 id="now">On now</h2>
          <WhyLabel view={view}>Exhibitions open today, by their dates</WhyLabel>
          <ul>
            {now.map((exhibition) => (
              <ExhibitionRow key={exhibition.id} exhibition={exhibition} view={view} />
            ))}
          </ul>
          <p>
            <Link href={viewHref(EXHIBITIONS_PATH, view)}>
              All {exhibitions.length} exhibitions
            </Link>
          </p>
        </section>
      )}
      <Behind view={view} vocabulary={vocabulary} themes={[]} data={data} />
    </Page>
  )
}
