import Link from 'next/link'

import {Page} from '../components/travel/Page.tsx'
import {PLAIN_VIEW} from '../lib/view.ts'

export default function NotFound() {
  return (
    <Page view={PLAIN_VIEW} here={{path: '/'}}>
      <div className="title">
        <h1>There’s no page here</h1>
        <p className="lead">
          It may have moved, or the link may be wrong. Type a word above, or{' '}
          <Link href="/">look through the year</Link>.
        </p>
      </div>
    </Page>
  )
}
