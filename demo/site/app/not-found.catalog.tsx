import Link from 'next/link'

import {Page} from '../components/catalog/Page.tsx'
import {PLAIN_VIEW} from '../lib/view.ts'

export default function NotFound() {
  return (
    <Page view={PLAIN_VIEW} here={{path: '/'}}>
      <div className="title-block">
        <h1>There’s no page here</h1>
        <p className="lead">
          It may have moved, or the link may be wrong. Search above, or{' '}
          <Link href="/">start from the subjects</Link>.
        </p>
      </div>
    </Page>
  )
}
