import type {Metadata} from 'next'

import {IndexPage} from '../../components/catalog/IndexPage.tsx'
import type {SearchParams} from '../../lib/view.ts'

export const metadata: Metadata = {title: 'Programs'}

const Programs = ({searchParams}: {searchParams: Promise<SearchParams>}) => (
  <IndexPage kind="program" searchParams={searchParams} />
)
export default Programs
