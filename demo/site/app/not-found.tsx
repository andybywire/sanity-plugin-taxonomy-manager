import Link from 'next/link'

import {Frame} from '../components/Frame.tsx'
import {PLAIN_VIEW} from '../lib/view.ts'

export default function NotFound() {
  return (
    <Frame view={PLAIN_VIEW} here={{path: '/'}}>
      <h1 className="search-title">There’s no page here</h1>
      <p>
        It may have moved, or the link may be wrong. Search above, or{' '}
        <Link href="/">start from the topics</Link>.
      </p>
    </Frame>
  )
}
