import Link from 'next/link'
import {ViewTransition, type CSSProperties, type ReactNode} from 'react'

import type {Museum, Work} from '../../lib/museum.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {WhyLabel} from '../Why.tsx'
import {roomPath} from './links.ts'
import {Cover, type Drawn} from './Picture.tsx'
import {Rooms, WingLink, type Ahead} from './WingLink.tsx'

/** How wide a room's picture is drawn, and that of a room inside one. */
const ROOM: Drawn = {phone: 360, wide: 280}
const INSIDE: Drawn = {phone: 180, wide: 240}

/**
 * #### Wings
 * The eight top themes, each with a picture. Choosing one opens it in place, with a picture for
 * each of its rooms, and the rooms inside a room beside it. Each is a link, so the address holds
 * what's open, and it works without scripts.
 */
export function Wings({
  museum: {vocabulary, within},
  pictures,
  open,
  view,
  kept,
  moving,
}: {
  museum: Museum
  pictures: ReadonlyMap<Concept, Work>
  open: Concept | undefined
  view: View
  /** The rest of the address. */
  kept: Record<string, string>
  /** The themes whose rooms can't grow from here, since they're elsewhere on the page. */
  moving: readonly Concept[]
}) {
  const card = (theme: Concept, drawn: Drawn, more?: ReactNode) => {
    const work = pictures.get(theme)
    return (
      <>
        {work?.picture && <Cover picture={work.picture} drawn={drawn} />}
        <span className="card-name">
          {theme.label} <small>{within(theme).length}</small>
          <span className="unseen"> works</span>
        </span>
        {more}
      </>
    )
  }
  const room = (theme: Concept, drawn: Drawn) => {
    const link = (
      <Link className="card" href={viewHref(roomPath(theme), view)}>
        {card(theme, drawn)}
      </Link>
    )
    if (moving.includes(theme)) return link
    return (
      <ViewTransition name={`room-${theme.slug}`} share="walk" default="none">
        {link}
      </ViewTransition>
    )
  }
  /** What opening a wing will show. */
  const aheadOf = (wing: Concept): Ahead[] =>
    withWorks(wing.narrower).flatMap((theme) =>
      [
        {theme, drawn: ROOM},
        ...withWorks(theme.narrower).map((one) => ({theme: one, drawn: INSIDE})),
      ].flatMap(({theme: one, drawn}) => {
        const picture = pictures.get(one)?.picture
        if (!picture) return []
        const {url, width, height} = picture
        return [{url, width, height, drawn}]
      }),
    )
  const withWorks = (themes: readonly Concept[]) =>
    themes.filter((theme) => within(theme).length > 0)

  return (
    <ul className="wings">
      {vocabulary.tops.map((wing, at) => {
        const isOpen = wing === open
        const id = `wing-${wing.slug}`
        // Its rooms are after the whole row it's in, which is four across, or two on a phone.
        const order = {
          '--at': at * 2,
          '--row4': (Math.floor(at / 4) * 4 + 3) * 2 + 1,
          '--row2': (Math.floor(at / 2) * 2 + 1) * 2 + 1,
        } as CSSProperties
        return (
          <li key={wing.id} style={order}>
            <WingLink
              id={id}
              href={`${viewHref('/', view, {...kept, ...(isOpen ? {} : {wing: wing.slug})})}#${id}`}
              isOpen={isOpen}
              ahead={isOpen ? [] : aheadOf(wing)}
            >
              {card(wing, {phone: 190, wide: 360})}
            </WingLink>
            {isOpen && (
              <Rooms wing={id}>
                <p>
                  {wing.definition}{' '}
                  <Link href={viewHref(roomPath(wing), view)}>
                    All {within(wing).length} works on one wall
                  </Link>
                </p>
                <WhyLabel view={view}>
                  Its themes in the vocabulary, and those inside each. A rule chose the pictures,
                  with most of them checked or picked by eye
                </WhyLabel>
                <ul>
                  {withWorks(wing.narrower).map((theme) => {
                    const inside = withWorks(theme.narrower)
                    return (
                      <li
                        key={theme.id}
                        className={inside.length > 0 ? 'has-rooms' : undefined}
                        style={{'--rooms': 1 + inside.length} as CSSProperties}
                      >
                        {room(theme, ROOM)}
                        {inside.length > 0 && (
                          <ul>
                            {inside.map((one) => (
                              <li key={one.id}>{room(one, INSIDE)}</li>
                            ))}
                          </ul>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </Rooms>
            )}
          </li>
        )
      })}
    </ul>
  )
}
