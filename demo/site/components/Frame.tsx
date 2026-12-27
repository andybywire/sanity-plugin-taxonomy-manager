import Form from 'next/form'
import Link from 'next/link'
import type {ReactNode} from 'react'

import {getEditing, settings} from '../app/data.ts'
import {viewHref, viewParams, type View} from '../lib/view.ts'
import {Arrow} from './Arrow.tsx'
import {WhyBar, WhySwitch, type Here} from './ViewControls.tsx'

/** #### Frame: what every page has: the notice, the search box, the "why" switch and the note. */
export async function Frame({
  view,
  here,
  query = '',
  children,
}: {
  view: View
  here: Here
  query?: string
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
        <div className="site-header">
          <Link className="site-name" href={viewHref('/', view)}>
            <span className="site-mark">
              <Arrow to="up" />
            </span>
            {settings.name}
          </Link>
          <Form className="search" action="/search" role="search" prefetch={false}>
            <input
              // A new search starts from the one on the page.
              key={query}
              type="search"
              name="q"
              defaultValue={query}
              aria-label="Search the library"
              placeholder="Search the library"
            />
            {Object.entries(viewParams(view)).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <button type="submit">Search</button>
          </Form>
          <WhySwitch here={here} view={view} />
        </div>
      </header>
      <WhyBar here={here} view={view} />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer">
        <h2>About this site</h2>
        {settings.about.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        {editing.on && (
          <p>
            {editing.drafts
              ? 'Showing drafts, for Presentation. '
              : 'Showing published content beside Studio. Drafts need a token: see demo/site/README.md. '}
            <a href="/api/draft-mode/disable">Leave this mode</a>
          </p>
        )}
      </footer>
    </>
  )
}
