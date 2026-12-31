import Link from 'next/link'

import {Page} from '../components/museum/Page.tsx'
import {PLAIN_VIEW} from '../lib/view.ts'

export default function NotFound() {
  return (
    <Page view={PLAIN_VIEW} here={{path: '/nothing-here'}}>
      <div className="plain">
        <h1 className="title">There’s no page here</h1>
        <p>
          It may have moved, or the link may be wrong. Type a word above, or{' '}
          <Link href="/">start from the front door</Link>.
        </p>
      </div>
    </Page>
  )
}
