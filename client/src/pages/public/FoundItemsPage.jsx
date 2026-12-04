import ItemListingPage from '../../components/items/ItemListingPage.jsx'
import { foundItems, itemCategories } from '../../data/items.js'

function FoundItemsPage() {
  return (
    <ItemListingPage
      items={foundItems}
      categories={itemCategories}
      kind="found"
    />
  )
}

export default FoundItemsPage
