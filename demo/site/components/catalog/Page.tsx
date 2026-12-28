import Form from 'next/form'
import Link from 'next/link'
import type {ReactNode} from 'react'

import {getEditing, settings} from '../../app/catalog-data.ts'
import type {Branch} from '../../lib/branch.ts'
import type {JsonLd} from '../../lib/jsonld.ts'
import {viewHref, viewParams, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {count} from '../../lib/words-for.ts'
import {WhyBar, WhySwitch, type Here} from '../ViewControls.tsx'
import {JsonLdScript, JsonText, Tree} from '../Why.tsx'
import {subjectPath} from './links.ts'

const SECTIONS = [
  ['/programs', 'Programs'],
  ['/courses', 'Courses'],
  ['/people', 'People'],
  ['/experts', 'Find an expert'],
  ['/connections', 'Connections'],
] as const

/** #### Page: what every page has: the notice, the way around, search, the switch and the note. */
export async function Page({
  view,
  here,
  data,
  query = '',
  filter = {},
  children,
}: {
  view: View
  here: Here
  data?: JsonLd
  query?: string
  /** Search's own settings, kept when searching again. */
  filter?: Record<string, string>
  children: ReactNode
}) {
  const editing = await getEditing()
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header>
        <p className="notice">{settings.notice}</p>
        <div className="masthead">
          <Link className="site-name" href={viewHref('/', view)}>
            {settings.name}
          </Link>
          <Form className="search" action="/search" role="search" prefetch={false}>
            <input
              // A new search starts from the one on the page.
              key={query}
              type="search"
              name="q"
              defaultValue={query}
              aria-label="Search the catalog"
              placeholder="Search the catalog"
            />
            {Object.entries({...filter, ...viewParams(view)}).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <button type="submit">Search</button>
          </Form>
          <WhySwitch here={here} view={view} />
          <nav className="sections" aria-label="Sections">
            <ul>
              {SECTIONS.map(([path, name]) => (
                <li key={path}>
                  <Link
                    href={viewHref(path, view)}
                    aria-current={here.path === path ? 'page' : undefined}
                  >
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <WhyBar here={here} view={view}>
        <strong>Yellow says why.</strong> Each label gives the reason a thing is on the page. The
        vocabulary and the page’s data are at the end.
      </WhyBar>
      <main id="content" tabIndex={-1}>
        {data && <JsonLdScript data={data} />}
        {children}
      </main>
      <footer className="site-footer">
        <h2>About this site</h2>
        <div>
          <p>{settings.about}</p>
          <p>{settings.aboutTags[view.tags]}</p>
          {editing.on && (
            <p>
              {editing.drafts
                ? 'Showing drafts, for Presentation. '
                : 'Showing published content beside Studio. Drafts need a token: see demo/site/README.md. '}
              <a href="/api/draft-mode/disable">Leave this mode</a>
            </p>
          )}
        </div>
      </footer>
    </>
  )
}

/** #### Behind: the "why" view's last part, the vocabulary's tree and the page's data. */
export function Behind({
  view,
  tree,
  treeTitle,
  data,
  about = [],
}: {
  view: View
  tree: Branch[]
  treeTitle: string
  data: JsonLd
  /** The subjects the data names, for saying what it's good for. */
  about?: readonly Concept[]
}) {
  if (!view.why) return null
  const matched = about.filter(({exactMatches}) => exactMatches.length > 0).length
  return (
    <section className="behind" aria-label="Behind this page">
      {tree.length > 0 && (
        <div className="behind-tree">
          <h2>{treeTitle}</h2>
          <Tree branches={tree} view={view} path={(slug) => subjectPath({slug})} />
        </div>
      )}
      <div className="behind-data" id="data">
        <h2>How other systems read this page</h2>
        <p>
          This data travels with the page, as JSON-LD. It names subjects by identifiers that stay
          the same if the wording changes, so another system can tell when two pages mean the same
          thing.
          {matched > 0 &&
            ` ${count(matched, 'subject')} here ${matched === 1 ? 'links' : 'each link'} to the heading that means the same in the Library of Congress Subject Headings.`}
        </p>
        <JsonText data={data} />
      </div>
    </section>
  )
}
