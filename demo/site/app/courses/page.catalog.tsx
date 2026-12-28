import type {Metadata} from 'next'

import {IndexPage} from '../../components/catalog/IndexPage.tsx'
import type {SearchParams} from '../../lib/view.ts'

export const metadata: Metadata = {title: 'Courses'}

const Courses = ({searchParams}: {searchParams: Promise<SearchParams>}) => (
  <IndexPage kind="course" searchParams={searchParams} />
)
export default Courses
