import ItemDetailsPage from '../../components/items/ItemDetailsPage.jsx'
import { foundItems } from '../../data/items.js'

function FoundItemDetailsPage() {
  return <ItemDetailsPage items={foundItems} kind="found" />
}

export default FoundItemDetailsPage
