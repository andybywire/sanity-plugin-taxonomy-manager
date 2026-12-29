import type {Metadata} from 'next'
import {notFound} from 'next/navigation'
import {ViewTransition, type CSSProperties} from 'react'

import {Doors} from '../../../components/museum/Doors.tsx'
import {roomPath} from '../../../components/museum/links.ts'
import {Opening} from '../../../components/museum/Opening.tsx'
import {Behind, ChosenBy, Page} from '../../../components/museum/Page.tsx'
import {readWall, Wall} from '../../../components/museum/Wall.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {editAttribute} from '../../../lib/edit.ts'
import {bestFor, PICKED} from '../../../lib/front.ts'
import {findInMuseum} from '../../../lib/museum-find.ts'
import {roomJsonLd} from '../../../lib/museum-jsonld.ts'
import {inRoom} from '../../../lib/museum.ts'
import {widestPiece} from '../../../lib/serif.ts'
import {param, PLAIN_VIEW, readView, type SearchParams} from '../../../lib/view.ts'
import {listed} from '../../../lib/words-for.ts'
import {getEditing, getMuseum, settings} from '../../museum-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const theme = (await getMuseum(PLAIN_VIEW)).vocabulary.bySlug.get(await slugIn(params))
  return {title: theme?.label ?? 'No page here', description: theme?.definition}
}

export default async function RoomPage({params, searchParams}: Props) {
  const asked = await searchParams
  const view = readView(asked)
  const museum = await getMuseum(view)
  const {vocabulary} = museum
  const theme = vocabulary.bySlug.get(await slugIn(params))
  if (!theme) notFound()

  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, theme.id, 'skosConcept')
  const works = museum.within(theme)
  const wall = readWall(asked, works)
  // The word that led here, if it did and the name doesn't say why. The address may say anything.
  const said = param(asked, 'said').trim().slice(0, 80)
  const led =
    said && findInMuseum(museum, said, settings).themes.find((one) => one.theme === theme)?.why
  const data = roomJsonLd(theme, museum, works.length, wall.shown)
  const path = roomPath(theme)
  const by = view.tags === 'autotag' ? ' by AutoTag' : ''

  return (
    <Page view={view} here={{path, params: wall.kept}} data={data} at={[theme]}>
      <ViewTransition name={`room-${theme.slug}`} share="walk" default="none">
        <div className="room">
          <Opening
            work={bestFor(museum, theme)[0]}
            view={view}
            why={
              theme.slug in PICKED
                ? 'A work with this theme, picked by eye to stand for it'
                : 'A work with this theme, picked by a rule to stand for it'
            }
          >
            <Doors
              themes={theme.broader}
              museum={museum}
              view={view}
              name="Part of"
              arrow="↑"
              why="The themes above this one in the vocabulary"
              edit={edit('broader')}
            />
            <header className="room-head">
              <h1
                className="title"
                style={{'--widest': widestPiece(theme.label)} as CSSProperties}
                data-sanity={edit('prefLabel')}
              >
                {theme.label}
              </h1>
              {led && <p className="led-here">{led}</p>}
              <p className="lead" data-sanity={edit('definition')}>
                {theme.definition}
              </p>
              {theme.altLabels.length > 0 && (
                <p data-sanity={edit('altLabel')}>Also called {listed(theme.altLabels)}.</p>
              )}
              <ChosenBy view={view} />
              <WhyLabel view={view}>
                The vocabulary’s own words, from {vocabulary.scheme.title}
              </WhyLabel>
            </header>
            <Doors
              themes={theme.narrower}
              museum={museum}
              view={view}
              name="Inside it"
              why="The themes beneath this one in the vocabulary"
            />
            <Doors
              themes={theme.related}
              museum={museum}
              view={view}
              name="Related"
              why="Marked as related in the vocabulary"
              edit={edit('related')}
            />
          </Opening>
        </div>
      </ViewTransition>
      {works.length > 0 ? (
        <Wall
          works={works}
          wall={wall}
          path={path}
          view={view}
          said="oldest first"
          why={(work) => `Tagged ${listed(inRoom(work, theme).map(({label}) => label))}${by}`}
        />
      ) : (
        <p className="closed">
          This room is closed. No work here has been given its theme
          {view.tags === 'autotag' && ' by AutoTag'}.
        </p>
      )}
      <Behind view={view} vocabulary={vocabulary} themes={[theme]} data={data} />
    </Page>
  )
}
