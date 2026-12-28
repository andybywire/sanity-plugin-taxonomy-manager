import {itemMetadata, ItemPage, type ItemProps} from '../../../components/catalog/ItemPage.tsx'

export const generateMetadata = itemMetadata('person')

const PersonPage = (props: ItemProps) => <ItemPage kind="person" {...props} />
export default PersonPage
