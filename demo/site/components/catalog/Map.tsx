/// <reference types="react/experimental" />
import Link from 'next/link'
import {ViewTransition, type ReactNode} from 'react'

import type {ConnectionsMap, MapGroup, MapLink, MapNode} from '../../lib/connections.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {listed} from '../../lib/words-for.ts'
import {WhyLabel} from '../Why.tsx'
import {mapPath, nodePath} from './links.ts'
import {MapLines} from './MapLines.tsx'

const KIND_NAMES = {program: 'Program', course: 'Course', person: 'Person', subject: 'Subject'}

const about = ({kind, detail}: MapNode) =>
  kind === 'subject'
    ? detail || KIND_NAMES.subject
    : detail
      ? `${KIND_NAMES[kind]}, ${detail}`
      : KIND_NAMES[kind]

/**
 * A place on both the old map and the new one slides from where it was, so that choosing one is
 * seen to move the map to it. Nothing slides for someone who asks for less motion.
 */
const Slides = ({node, children}: {node: MapNode; children: ReactNode}) => (
  <ViewTransition name={`map-${node.kind}-${node.slug}`} default="map-node">
    {children}
  </ViewTransition>
)

/** The reasons for the links that end at a place. */
const reasonsFor = (links: readonly MapLink[], {id}: MapNode) =>
  links.filter(({to}) => to === id).map(({reason}) => reason)

function Reasons({links, node, view}: {links: readonly MapLink[]; node: MapNode; view: View}) {
  if (!view.why) return null
  return reasonsFor(links, node).map((reason) => (
    <WhyLabel key={reason} view={view}>
      {reason}
    </WhyLabel>
  ))
}

function Group({group, links, view}: {group: MapGroup; links: readonly MapLink[]; view: View}) {
  const {key, title, nodes, more} = group
  return (
    <div className={`map-group is-${key}`} data-column={key in KIND_NAMES ? '' : undefined}>
      <h3>{title}</h3>
      {nodes.length === 0 && <p className="map-none">None</p>}
      <ul>
        {nodes.map((node) => (
          <li key={node.id}>
            <Slides node={node}>
              <Link
                className={
                  node.kind === 'subject'
                    ? 'node is-subject'
                    : node.alone
                      ? 'node is-alone'
                      : 'node'
                }
                data-node={node.id}
                href={viewHref(mapPath(node), view)}
                scroll={false}
              >
                <span className="node-about">{about(node)}</span>
                <span className="node-name">{node.label}</span>
              </Link>
            </Slides>
            <Reasons links={links} node={node} view={view} />
          </li>
        ))}
      </ul>
      {more > 0 && <p className="map-more">and {more} more</p>}
    </div>
  )
}

/** #### Legend: what each kind of line means. */
export const Legend = ({around}: Pick<ConnectionsMap, 'around'>) => (
  <ul className="legend">
    {(
      [
        ['hand', 'Linked by hand'],
        ['tag', 'Linked by a tag'],
        ...(around === 'subject' ? [['vocabulary', 'Placed in the vocabulary']] : []),
      ] as const
    ).map(([kind, name]) => (
      <li key={kind}>
        <svg viewBox="0 0 48 8" aria-hidden="true">
          <path className={`is-${kind}`} d="M0 4H48" />
        </svg>
        {name}
      </li>
    ))}
    {around === 'subject' && (
      <li>
        <span className="legend-alone" aria-hidden="true" />
        Held here by the subject alone
      </li>
    )}
  </ul>
)

/** #### Map: the places, laid out by how they're linked, with the lines drawn between them. */
export function Map({map, view}: {map: ConnectionsMap; view: View}) {
  const {around, focus, groups, links} = map
  const [first, ...rest] = groups.map((group) => (
    <Group key={group.key} group={group} links={links} view={view} />
  ))
  return (
    <div className={`map is-around-${around}`}>
      <MapLines
        around={around}
        // Only what it draws. A tag's subject would take its hidden labels to the browser.
        links={links.map(({from, to, kind}) => ({from, to, kind}))}
        focus={focus.id}
      />
      {first}
      <div className="map-focus">
        <Slides node={focus}>
          <div
            className={focus.kind === 'subject' ? 'node is-focus is-subject' : 'node is-focus'}
            data-node={focus.id}
            id="map-focus"
            tabIndex={-1}
          >
            <span className="node-about">{about(focus)}</span>
            <span className="node-name">{focus.label}</span>
            <Link href={viewHref(nodePath(focus), view)}>Open page</Link>
          </div>
        </Slides>
      </div>
      {rest}
    </div>
  )
}

/** #### Map List: everything on the map, in words. */
export function MapList({map, view}: {map: ConnectionsMap; view: View}) {
  const {around, focus, groups, links} = map
  const byId = new globalThis.Map(
    [focus, ...groups.flatMap(({nodes}) => nodes)].map((node) => [node.id, node]),
  )
  const joined = groups.find(({key}) => key === 'joined')
  // What a subject joins goes under that subject, which is what the map's lines say.
  const lists: MapGroup[] = groups.flatMap((group) => {
    if (group.key !== 'subjects' || !joined) return group.key === 'joined' ? [] : [group]
    return [
      group,
      ...group.nodes.flatMap((subject): MapGroup[] => {
        const nodes = joined.nodes.filter(({id}) =>
          links.some(({from, to}) => from === subject.id && to === id),
        )
        return nodes.length > 0
          ? [{...joined, title: `Joined through ${subject.label}`, nodes, more: 0}]
          : []
      }),
    ]
  })
  const byHand = ({id}: MapNode) =>
    links.flatMap(({kind, from, to}) => {
      const other =
        kind !== 'hand' || around === 'item' ? '' : from === id ? to : to === id ? from : ''
      return byId.get(other)?.label ?? []
    })
  return (
    <div className="map-list">
      {lists
        .filter(({nodes}) => nodes.length > 0)
        .map(({title, nodes, more}) => (
          <section key={title} aria-label={title}>
            <h3>{title}</h3>
            <ul>
              {nodes.map((node) => (
                <li key={node.id}>
                  <p>
                    <Link className="map-list-name" href={viewHref(mapPath(node), view)}>
                      {node.label}
                    </Link>{' '}
                    <span className="map-list-about">{about(node)}</span>{' '}
                    <Link
                      className="map-list-open"
                      href={viewHref(nodePath(node), view)}
                      aria-label={`Open page: ${node.label}`}
                    >
                      Open page
                    </Link>
                  </p>
                  {!view.why && byHand(node).length > 0 && (
                    <p className="map-list-hand">Also linked by hand to {listed(byHand(node))}</p>
                  )}
                  <Reasons links={links} node={node} view={view} />
                </li>
              ))}
            </ul>
            {more > 0 && <p className="map-more">and {more} more</p>}
          </section>
        ))}
      {joined && joined.more > 0 && (
        <p className="map-more">
          {joined.more} more {joined.more === 1 ? 'is' : 'are'} joined to {focus.label} by subject
          alone. The page for {focus.label} has the closest.
        </p>
      )}
    </div>
  )
}
