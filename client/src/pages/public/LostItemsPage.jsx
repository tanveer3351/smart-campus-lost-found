import ItemListingPage from '../../components/items/ItemListingPage.jsx'
import { itemCategories, lostItems } from '../../data/items.js'

function LostItemsPage() {
  return (
    <ItemListingPage
      items={lostItems}
      categories={itemCategories}
      kind="lost"
    />
  )
}

export default LostItemsPage
