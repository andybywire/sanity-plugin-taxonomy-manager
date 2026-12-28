import {itemMetadata, ItemPage, type ItemProps} from '../../../components/catalog/ItemPage.tsx'

export const generateMetadata = itemMetadata('program')

const ProgramPage = (props: ItemProps) => <ItemPage kind="program" {...props} />
export default ProgramPage
