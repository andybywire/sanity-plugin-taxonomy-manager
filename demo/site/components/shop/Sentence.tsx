import Form from 'next/form'
import Link from 'next/link'

import {
  chosen,
  countNoScent,
  EMPTY_SENTENCE,
  sentenceParams,
  type Sentence as Said,
} from '../../lib/sentence.ts'
import type {Shop} from '../../lib/shop.ts'
import {viewParams, type View} from '../../lib/view.ts'
import {OPENING, sentenceParts} from '../../lib/wording.ts'
import {sites, type Question} from '../../settings.ts'
import {sentenceHref} from './links.ts'
import {blankId} from './places.ts'

/**
 * #### Sentence
 * The site's main feature: one sentence with four blanks. Each blank is a link that opens its
 * options below, or closes them, so it works by keyboard and without scripts.
 */
export function Sentence({
  shop,
  sentence,
  open,
  view,
}: {
  shop: Shop
  sentence: Said
  open: Question | undefined
  view: View
}) {
  const unscented = countNoScent(shop, sentence)
  return (
    <div className="sentence">
      <h1>
        {OPENING}{' '}
        {sentenceParts(sentence.choices).map(({question, lead, words, concept}, at, all) => (
          <span key={question}>
            {lead}{' '}
            <span className="blank-end">
              <Link
                id={blankId(question)}
                className={concept ? 'blank is-filled' : 'blank'}
                href={sentenceHref(sentence, view, {
                  open: open === question ? undefined : question,
                })}
                scroll={false}
                aria-expanded={open === question}
                aria-label={`${words} (${sites.shop.questions[question].name.toLowerCase()})`}
              >
                {words}
              </Link>
              {at === all.length - 1 ? '.' : ','}
            </span>{' '}
          </span>
        ))}
      </h1>
      <div className="sentence-foot">
        {/* Like an option, it can't be turned on where that would leave nothing. */}
        {unscented === 0 && !sentence.noScent ? (
          <p className="switch is-none">
            No added scent <span className="option-count">0</span>
          </p>
        ) : (
          <Form action="/" scroll={false} prefetch={false}>
            {Object.entries({
              ...sentenceParams({...sentence, noScent: !sentence.noScent}),
              ...(open ? {open} : {}),
              ...viewParams(view),
            }).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <button className="switch" type="submit" role="switch" aria-checked={sentence.noScent}>
              <span className="switch-track" aria-hidden="true" />
              No added scent
              {!sentence.noScent && (
                <span className="option-count">
                  {unscented}
                  <span className="unseen"> {unscented === 1 ? 'product' : 'products'}</span>
                </span>
              )}
            </button>
          </Form>
        )}
        {chosen(sentence).length > 0 && (
          <Link href={sentenceHref(EMPTY_SENTENCE, view)} scroll={false}>
            Start again
          </Link>
        )}
      </div>
    </div>
  )
}
