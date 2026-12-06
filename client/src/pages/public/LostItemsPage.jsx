import ItemListingPage from '../../components/items/ItemListingPage.jsx'
import { itemCategories } from '../../data/items.js'

function LostItemsPage() {
  return (
    <ItemListingPage
      categories={itemCategories}
      kind="lost"
    />
  )
}

export default LostItemsPage
