import Link from 'next/link'

import type {ThemeComparison} from '../../lib/museum.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {WhyLabel} from '../Why.tsx'
import {roomPath} from './links.ts'
import {ChosenBy} from './Page.tsx'

/** #### Themes: a work's or an exhibition's themes, each a link into its room. */
export const Themes = ({
  themes,
  view,
  none,
  edit,
}: {
  themes: readonly Concept[]
  view: View
  /** What to say when there are none. */
  none: string
  edit?: string
}) => (
  <section className="themes" aria-labelledby="themes" data-sanity={edit}>
    <h2 id="themes">{themes.length === 1 ? 'Theme' : 'Themes'}</h2>
    {themes.length === 0 ? (
      <p>{none}</p>
    ) : (
      <>
        <ul>
          {themes.map((theme) => (
            <li key={theme.id}>
              <Link href={viewHref(roomPath(theme), view)}>{theme.label}</Link>
            </li>
          ))}
        </ul>
        <ChosenBy view={view} />
      </>
    )}
    <WhyLabel view={view}>
      {view.tags === 'autotag' ? 'Tags, given by AutoTag' : 'Tags, from the reviewed set'}
    </WhyLabel>
  </section>
)

/** #### Judging: AutoTag's themes on one page, against the reviewed ones. */
export const Judging = ({
  comparison: {kept, added, removed},
  view,
}: {
  comparison: ThemeComparison
  view: View
}) => (
  <section className="judging" aria-labelledby="judging">
    <h2 id="judging">AutoTag and the review</h2>
    <p>
      “The review” is the themes an AI chose by reading each record, standing in for a person’s. No
      curator has checked them.
    </p>
    {kept.length + added.length === 0 && (
      <p>
        <strong>This one hasn’t any reviewed themes yet,</strong> so what AutoTag gave can’t be
        judged against them.
      </p>
    )}
    <dl>
      {(
        [
          ['AutoTag gave, and the review kept', kept],
          ['The review added', added],
          [kept.length + added.length === 0 ? 'AutoTag gave' : 'The review removed', removed],
        ] as [string, Concept[]][]
      ).map(([title, themes]) => (
        <div key={title}>
          <dt>{title}</dt>
          {themes.length === 0 && <dd>None</dd>}
          {themes.map((theme) => (
            <dd key={theme.id}>
              <Link href={viewHref(roomPath(theme), view)}>{theme.label}</Link>
            </dd>
          ))}
        </div>
      ))}
    </dl>
  </section>
)
