import type {Metadata} from 'next'

import {IndexPage} from '../../components/catalog/IndexPage.tsx'
import type {SearchParams} from '../../lib/view.ts'

export const metadata: Metadata = {title: 'People'}

const People = ({searchParams}: {searchParams: Promise<SearchParams>}) => (
  <IndexPage kind="person" searchParams={searchParams} />
)
export default People
