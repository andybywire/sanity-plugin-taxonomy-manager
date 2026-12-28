import {itemMetadata, ItemPage, type ItemProps} from '../../../components/catalog/ItemPage.tsx'

export const generateMetadata = itemMetadata('course')

const CoursePage = (props: ItemProps) => <ItemPage kind="course" {...props} />
export default CoursePage
