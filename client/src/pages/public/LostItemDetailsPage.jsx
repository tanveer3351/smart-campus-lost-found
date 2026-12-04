import ItemDetailsPage from '../../components/items/ItemDetailsPage.jsx'
import { lostItems } from '../../data/items.js'

function LostItemDetailsPage() {
  return <ItemDetailsPage items={lostItems} kind="lost" />
}

export default LostItemDetailsPage
