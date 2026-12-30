import type {Metadata} from 'next'
import Link from 'next/link'
import {notFound} from 'next/navigation'
import type {CSSProperties} from 'react'

import {placePath, roomPath} from '../../../components/museum/links.ts'
import {Opening} from '../../../components/museum/Opening.tsx'
import {Behind, ChosenBy, Page} from '../../../components/museum/Page.tsx'
import {readWall, Wall} from '../../../components/museum/Wall.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {leadOf} from '../../../lib/front.ts'
import {placeJsonLd} from '../../../lib/museum-jsonld.ts'
import {placesIn, type Museum, type Work} from '../../../lib/museum.ts'
import {widestPiece} from '../../../lib/serif.ts'
import {PLAIN_VIEW, readView, viewHref, type SearchParams} from '../../../lib/view.ts'
import {getMuseum} from '../../museum-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const find = async (museum: Museum, params: Props['params']) => {
  const path = `/places/${decodeURIComponent((await params).slug)}`
  return placesIn(museum).find(({place}) => placePath(place) === path)
}

/** The themes a place's works have, the most first. */
const themesOf = ({vocabulary}: Museum, works: readonly Work[]) =>
  vocabulary.concepts
    .map((theme) => ({theme, count: works.filter(({themes}) => themes.includes(theme)).length}))
    .filter(({count}) => count > 0)
    .sort((a, b) => b.count - a.count)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const found = await find(await getMuseum(PLAIN_VIEW), params)
  return {title: found ? `From ${found.place}` : 'No page here'}
}

export default async function PlacePage({params, searchParams}: Props) {
  const asked = await searchParams
  const view = readView(asked)
  const museum = await getMuseum(view)
  const found = await find(museum, params)
  if (!found) notFound()

  const {place, works} = found
  const wall = readWall(asked, works)
  const data = placeJsonLd(place, works.length, wall.shown)
  const themes = themesOf(museum, works)
  const path = placePath(place)
  return (
    <Page view={view} here={{path, params: wall.kept}} data={data}>
      <Opening
        work={leadOf(works)}
        view={view}
        why="One of them, picked by a rule for how it looks"
      >
        <header className="room-head">
          <h1 className="title" style={{'--widest': widestPiece(place)} as CSSProperties}>
            {place}
          </h1>
          {themes.length > 0 && (
            <>
              <p>
                The commonest themes among its works:{' '}
                {themes.slice(0, 6).map(({theme, count}, at) => (
                  <span key={theme.id}>
                    {at > 0 && ', '}
                    <Link href={viewHref(roomPath(theme), view)}>{theme.label}</Link> {count}
                  </span>
                ))}
                .
              </p>
              <ChosenBy view={view} />
            </>
          )}
          <WhyLabel view={view}>
            A place is a fact, read from the start of each record’s culture. It isn’t a theme
          </WhyLabel>
        </header>
      </Opening>
      <Wall
        works={works}
        wall={wall}
        path={path}
        view={view}
        said="oldest first"
        why={(work) => `Its record says “${work.record.culture}”`}
      />
      <Behind view={view} vocabulary={museum.vocabulary} themes={[]} data={data} />
    </Page>
  )
}
