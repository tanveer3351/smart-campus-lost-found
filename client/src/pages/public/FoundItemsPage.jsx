import ItemListingPage from '../../components/items/ItemListingPage.jsx'
import { itemCategories } from '../../data/items.js'

function FoundItemsPage() {
  return (
    <ItemListingPage
      categories={itemCategories}
      kind="found"
    />
  )
}

export default FoundItemsPage
