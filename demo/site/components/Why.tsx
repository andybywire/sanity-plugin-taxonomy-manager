import Link from 'next/link'
import type {ReactNode} from 'react'

import type {Branch} from '../lib/branch.ts'
import type {JsonLd as Data} from '../lib/jsonld.ts'
import {jsonLdScript} from '../lib/jsonld.ts'
import {viewHref, type View} from '../lib/view.ts'
import {count} from '../lib/words-for.ts'
import {topicPath} from '../settings.ts'

/** A yellow label with the reason for the thing beside it. Nothing, with "why" off. */
export function WhyLabel({view, children}: {view: View; children: ReactNode}) {
  return view.why ? <p className="why-label">{children}</p> : null
}

/** The page's data for other systems. In every page, with "why" on or off. */
export const JsonLdScript = ({data}: {data: Data}) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html: jsonLdScript(data)}} />
)

export function Tree({
  branches,
  view,
  path = topicPath,
}: {
  branches: Branch[]
  view: View
  /** Where a concept's page is. */
  path?: (slug: string) => string
}) {
  return (
    <ul>
      {branches.map(({concept, focus, children, more}) => (
        <li key={concept.id}>
          <span className={focus ? 'tree-here' : undefined}>
            <Link href={viewHref(path(concept.slug), view)}>{concept.label}</Link>
          </span>
          {more > 0 && (
            <span className="tree-more">
              {children.length > 0 ? `and ${more} more beneath` : `${more} beneath`}
            </span>
          )}
          {children.length > 0 && <Tree branches={children} view={view} path={path} />}
        </li>
      ))}
    </ul>
  )
}

/** JSON as text, with its keys and identifiers told apart. */
export function JsonText({data}: {data: Data}) {
  const parts = JSON.stringify(data, null, 2).split(/("(?:[^"\\]|\\.)*")(?=(:?))/)
  return (
    <pre tabIndex={0} role="region" aria-label="This page’s JSON-LD">
      <code>
        {parts.map((part, index) => {
          if (index % 3 === 2) return null
          if (index % 3 === 0) return part
          const isKey = parts[index + 1] === ':'
          const isId = /^"https?:\/\/(?!schema\.org|www\.w3\.org)/.test(part)
          return (
            <span key={index} className={isKey ? 'json-key' : isId ? 'json-id' : undefined}>
              {part}
            </span>
          )
        })}
      </code>
    </pre>
  )
}

/** #### Behind the Page: the "why" view's last part, the vocabulary's tree and the page's data. */
export function BehindThePage({
  view,
  tree,
  treeTitle = 'Where it sits in the vocabulary',
  data,
  about,
}: {
  view: View
  tree: Branch[]
  treeTitle?: string
  data: Data
  /** The topics the data names, for saying what it's good for. */
  about: readonly {exactMatches: string[]}[]
}) {
  if (!view.why) return null
  const matched = about.filter(({exactMatches}) => exactMatches.length > 0).length
  return (
    <section className="behind" aria-label="Behind this page">
      {tree.length > 0 && (
        <div className="behind-tree">
          <h2>{treeTitle}</h2>
          <Tree branches={tree} view={view} />
        </div>
      )}
      <div className="behind-data">
        <h2>How other systems read this page</h2>
        <p>
          This data travels with the page, as JSON-LD. It names topics by identifiers that stay the
          same if the wording changes, so another system can tell when two pages mean the same
          thing.
          {matched > 0 &&
            ` ${count(matched, 'topic')} here also ${matched === 1 ? 'links' : 'link'} to the same term in MeSH, the National Library of Medicine’s vocabulary.`}
        </p>
        <JsonText data={data} />
      </div>
    </section>
  )
}
