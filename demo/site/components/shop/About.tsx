import Link from 'next/link'

import {sentenceHref, termPath} from './links.ts'
import {othersLike} from '../../lib/alongside.ts'
import type {Product, Shop, ShopComparison, Tagged} from '../../lib/shop.ts'
import {viewHref, type View} from '../../lib/view.ts'
import type {Concept} from '../../lib/vocabulary.ts'
import {aboutParts} from '../../lib/wording.ts'
import {QUESTIONS, sites, type Question} from '../../settings.ts'
import {WhyLabel} from '../Why.tsx'

const whose = (view: View) =>
  view.tags === 'autotag' ? 'given by AutoTag' : 'from the reviewed set'

type Edit = (path: string) => string | undefined

/**
 * #### About
 * A thing's tags on orange, which is where the site keeps them: as a sentence of its own, whose
 * words are links, and with the way to look for others like it.
 */
export function About({one, shop, view, edit}: {one: Product; shop: Shop; view: View; edit: Edit}) {
  const parts = aboutParts(one.tags)
  const like = othersLike(shop, one)
  return (
    <section className="about" aria-labelledby="about">
      <h2 id="about">What it’s about</h2>
      {parts.length === 0 ? (
        <p>
          {view.tags === 'autotag' ? 'AutoTag gave it no tags.' : 'It has no tags.'} The sentence
          won’t find it, except with every blank empty.
        </p>
      ) : (
        <p className="about-sentence">
          {parts.map((part, at) =>
            typeof part === 'string' ? (
              part
            ) : (
              <Link
                key={at}
                href={viewHref(termPath(part.concept), view)}
                data-sanity={edit(fieldOf(one, part.concept))}
              >
                {part.words}
              </Link>
            ),
          )}
        </p>
      )}
      {like && (
        <p className="about-more">
          <Link href={sentenceHref(like.sentence, view)}>
            See {like.count === 1 ? 'another' : `${like.count} others`} like it
          </Link>
        </p>
      )}
      <WhyLabel view={view}>
        {parts.length > 0
          ? `Tags, ${whose(view)}. The sentence is made from them, and nobody wrote it`
          : `No tags, ${whose(view)}`}
      </WhyLabel>
    </section>
  )
}

const fieldOf = ({tags}: Tagged, concept: Concept) => {
  const question = QUESTIONS.find((one) => tags[one].includes(concept))!
  return sites.shop.questions[question].field
}

/** What a guide is on. It isn't made with anything, so a product's names don't suit it. */
const GUIDE_NAMES: Readonly<Record<Question, string>> = {
  help: 'Concerns',
  made: 'Ingredients',
  stand: 'Values',
  step: 'Routine steps',
}

/** #### Tag List: a guide's tags by the question each answers. */
export const TagList = ({one, view, edit}: {one: Tagged; view: View; edit: Edit}) => {
  const asked = QUESTIONS.filter((question) => one.tags[question].length > 0)
  return (
    <section className="about" aria-labelledby="about">
      <h2 id="about">What it’s about</h2>
      {asked.length === 0 && (
        <p>{view.tags === 'autotag' ? 'AutoTag gave it no tags.' : 'It has no tags.'}</p>
      )}
      <dl className="tag-list">
        {asked.map((question) => (
          <div key={question} data-sanity={edit(sites.shop.questions[question].field)}>
            <dt>{GUIDE_NAMES[question]}</dt>
            {one.tags[question].map((concept) => (
              <dd key={concept.id}>
                <Link href={viewHref(termPath(concept), view)}>{concept.label}</Link>
              </dd>
            ))}
          </div>
        ))}
      </dl>
      <WhyLabel view={view}>
        {asked.length > 0 ? `Tags, ${whose(view)}` : `No tags, ${whose(view)}`}
      </WhyLabel>
    </section>
  )
}

/** #### Judging: AutoTag's tags on one thing, against the reviewed ones. */
export function Judging({
  comparison: {kept, added, removed},
  questionOf,
  view,
}: {
  comparison: ShopComparison
  questionOf: Shop['questionOf']
  view: View
}) {
  const name = (question: Question) => sites.shop.questions[question].name.toLowerCase()
  return (
    <section className="judging" aria-labelledby="judging">
      <h2 id="judging">AutoTag and the review</h2>
      <p>
        “The review” is the tags each page was written to have, standing in for a person’s. Nobody
        has reviewed them yet.
      </p>
      <dl>
        {(
          [
            ['AutoTag gave, and the review kept', 'None', kept],
            ['The review added', 'Nothing', added],
            ['The review removed', 'Nothing', removed],
          ] as [string, string, Concept[]][]
        ).map(([title, none, concepts]) => (
          <div key={title}>
            <dt>{title}</dt>
            {concepts.length === 0 && <dd>{none}</dd>}
            {concepts.map((concept) => (
              <dd key={concept.id}>
                <Link href={viewHref(termPath(concept), view)}>{concept.label}</Link>{' '}
                <span>{name(questionOf(concept))}</span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  )
}
