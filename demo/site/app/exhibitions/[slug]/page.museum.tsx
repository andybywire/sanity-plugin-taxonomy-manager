import {PortableText, type PortableTextBlock} from '@portabletext/react'
import type {Metadata} from 'next'
import {notFound} from 'next/navigation'
import type {CSSProperties} from 'react'

import {dates} from '../../../components/museum/ExhibitionRow.tsx'
import {exhibitionPath} from '../../../components/museum/links.ts'
import {Opening} from '../../../components/museum/Opening.tsx'
import {Behind, GENERATED, Page} from '../../../components/museum/Page.tsx'
import {Judging, Themes} from '../../../components/museum/Themes.tsx'
import {Hung, readWall, Wall} from '../../../components/museum/Wall.tsx'
import {WhyLabel} from '../../../components/Why.tsx'
import {editAttribute} from '../../../lib/edit.ts'
import {leadOf} from '../../../lib/front.ts'
import {exhibitionJsonLd} from '../../../lib/museum-jsonld.ts'
import {compareThemes, leftOut} from '../../../lib/museum.ts'
import {widestPiece} from '../../../lib/serif.ts'
import {PLAIN_VIEW, readView, type SearchParams} from '../../../lib/view.ts'
import {listed} from '../../../lib/words-for.ts'
import {getBody, getBothMuseums, getEditing, getMuseum, settings} from '../../museum-data.ts'

type Props = {params: Promise<{slug: string}>; searchParams: Promise<SearchParams>}

const slugIn = async (params: Props['params']) => decodeURIComponent((await params).slug)

/** How many of the works it left out to show. */
const FEW = 8

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const exhibition = (await getMuseum(PLAIN_VIEW)).exhibition(await slugIn(params))
  return {title: exhibition?.title ?? 'No page here', description: exhibition?.description}
}

export default async function ExhibitionPage({params, searchParams}: Props) {
  const asked = await searchParams
  const view = readView(asked)
  const slug = await slugIn(params)
  const museum = await getMuseum(view)
  const exhibition = museum.exhibition(slug)
  if (!exhibition) notFound()

  const {on: editing} = await getEditing()
  const edit = editAttribute(editing, exhibition.id, settings.types.exhibition)
  const {title, description, themes, works} = exhibition
  const wall = readWall(asked, works)
  const others = leftOut(museum, exhibition)
  const data = exhibitionJsonLd(exhibition, museum)
  const body = await getBody('exhibition', slug)
  const both = view.judge ? await getBothMuseums() : undefined
  const comparison =
    both && compareThemes(both.reviewed.exhibition(slug)!, both.autotag.exhibition(slug)!)
  const path = exhibitionPath(exhibition)

  return (
    <Page view={view} here={{path, params: wall.kept}} data={data} at={themes}>
      <Opening
        work={leadOf(works)}
        view={view}
        why="One of its works, picked by a rule for how it looks"
      >
        <header className="room-head is-exhibition">
          <p className="dates" data-sanity={edit('opensOn')}>
            {dates(exhibition)}
          </p>
          <h1
            className="title"
            style={{'--widest': widestPiece(title)} as CSSProperties}
            data-sanity={edit('title')}
          >
            {title}
          </h1>
          <p className="lead" data-sanity={edit('shortDescription')}>
            {description}
          </p>
          <p className="chosen-by">{GENERATED}</p>
          <Themes
            themes={themes}
            view={view}
            none={
              view.tags === 'autotag'
                ? 'AutoTag gave this one none.'
                : 'None. What joins these works isn’t a theme in the vocabulary.'
            }
            edit={edit(settings.themes)}
          />
        </header>
      </Opening>
      <Wall
        works={works}
        wall={wall}
        path={path}
        view={view}
        said="in the exhibition’s order"
        why={() => 'On the exhibition’s list, which an LLM generated'}
      />
      <div className="exhibition">
        <div className="text" data-sanity={edit('body')}>
          <PortableText value={body as PortableTextBlock[]} />
        </div>
        {comparison && <Judging comparison={comparison} view={view} />}
      </div>
      {others.length > 0 && (
        <section className="elsewhere" aria-labelledby="left-out">
          <h2 id="left-out">On its themes, and left out</h2>
          <p>
            {others.length > FEW
              ? `The closest ${FEW} of the ${others.length.toLocaleString('en-US')} other works with one of its themes.`
              : 'Other works with one of its themes.'}
          </p>
          <WhyLabel view={view}>
            Found by a rule: the works that share the most themes with the exhibition
          </WhyLabel>
          <ul className="works">
            {others.slice(0, FEW).map(({work, shared}) => (
              <Hung key={work.id} work={work} view={view}>
                <p className="shared">{listed(shared.map(({label}) => label))}</p>
              </Hung>
            ))}
          </ul>
        </section>
      )}
      <Behind view={view} vocabulary={museum.vocabulary} themes={themes} data={data} />
    </Page>
  )
}
