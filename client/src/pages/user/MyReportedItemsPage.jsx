import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import ItemCard from '../../components/items/ItemCard.jsx'
import { foundItems, itemCategories, lostItems } from '../../data/items.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

function MyReportedItemsPage({ type }) {
  const isLost = type === 'lost'
  const itemType = isLost ? 'lost' : 'found'
  const itemTitle = isLost ? 'My Lost Items' : 'My Found Items'
  const reportPath = isLost ? '/report-item' : '/report-found-item'
  const reportButtonLabel = isLost ? 'Report Lost Item' : 'Report Found Item'
  const items = isLost ? lostItems : foundItems
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const keywordId = `my-${itemType}-keyword`
  const categoryId = `my-${itemType}-category`
  const locationId = `my-${itemType}-location`
  const emptyTitleId = `my-${itemType}-items-empty-title`
  useDashboardPageMetadata(
    `${itemTitle} | Smart Campus Lost & Found`,
    [
      'lost-items-page',
      'my-lost-items-page',
      ...(isLost ? [] : ['found-items-page']),
    ],
  )

  const matchingItems = useMemo(() => {
    const keywordTerms = keyword
      .trim()
      .toLocaleLowerCase()
      .split(/\s+/)
      .filter(Boolean)
    const selectedCategory = category.trim().toLocaleLowerCase()
    const selectedLocation = location.trim().toLocaleLowerCase()

    return items.filter((item) => {
      const searchableText = [
        item.title,
        item.description,
        item.location,
        item.date,
        item.category,
        item.status,
        ...(item.keywords || []),
      ]
        .join(' ')
        .toLocaleLowerCase()
      const matchesKeyword = keywordTerms.every((term) =>
        searchableText.includes(term),
      )
      const matchesCategory =
        !selectedCategory ||
        item.category.toLocaleLowerCase() === selectedCategory
      const matchesLocation =
        !selectedLocation ||
        item.location.toLocaleLowerCase().includes(selectedLocation)

      return matchesKeyword && matchesCategory && matchesLocation
    })
  }, [category, items, keyword, location])

  const clearFilters = () => {
    setKeyword('')
    setCategory('')
    setLocation('')
  }

  return (
    <main className="dashboard-main my-lost-items-main">
      <section className="my-lost-items-hero" aria-labelledby={`${itemType}-items-heading`}>
        <div className="my-lost-items-hero-content">
          <Link className="my-lost-items-back" to="/user-dashboard">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            Back to dashboard
          </Link>
          <h1 className="my-lost-items-title" id={`${itemType}-items-heading`}>
            {itemTitle}
          </h1>
          <p className="my-lost-items-description">
            Preview sample {itemType} listings with searchable details. They are not linked to
            your account.
          </p>
        </div>
      </section>

      <div className="my-lost-items-content">
        <p className="preview-unavailable-note" role="status">
          These are sample public listings, not your report history. Reports created from the
          form preview are not submitted or saved here.
        </p>
        <form
          className="lost-items-filters my-lost-items-filters"
          onSubmit={(event) => {
            event.preventDefault()
            setKeyword((currentKeyword) => currentKeyword.trim())
          }}
          role="search"
          aria-label={`Search your ${itemType} item reports`}
        >
          <div className="lost-items-keyword">
            <label className="lost-items-keyword-field">
              <span className="lost-items-visually-hidden">Search by keyword</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
              <input
                id={keywordId}
                name="keyword"
                type="search"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="Search by keyword..."
                autoComplete="off"
              />
            </label>
            <button
              className="lost-items-search-button"
              type="submit"
              aria-label={`Search your ${itemType} reports`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
            </button>
          </div>
          <label className="lost-items-select-field">
            <span className="lost-items-visually-hidden">Filter by category</span>
            <select
              id={categoryId}
              name="category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All Categories</option>
              {itemCategories.map((category) => (
                <option value={category} key={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label className="lost-items-location-field">
            <span className="lost-items-visually-hidden">Filter by location</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <input
              id={locationId}
              name="location"
              type="search"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Filter by location..."
              autoComplete="off"
            />
          </label>
        </form>

        <p className="my-reported-items-count" role="status" aria-live="polite">
          Showing {matchingItems.length} of {items.length} sample {itemType} items.
        </p>
        {matchingItems.length > 0 ? (
          <section
            className="recent-lost-boxes lost-items-grid my-reported-items-grid"
            aria-label={`Sample ${itemType} items`}
          >
            {matchingItems.map((item) => (
              <ItemCard item={item} kind={itemType} key={item.id} />
            ))}
          </section>
        ) : (
          <section className="my-lost-items-empty" aria-labelledby={emptyTitleId}>
            <div className="my-lost-items-empty-icon" aria-hidden="true">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="27"
                height="27"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
            </div>
            <h2 id={emptyTitleId}>No matching sample {itemType} items</h2>
            <p className="my-lost-items-empty-description" role="status">
              Try changing your search or filters.
            </p>
            <button
              className="my-lost-items-clear-button"
              type="button"
              onClick={clearFilters}
            >
              Clear filters
            </button>
            <Link className="my-lost-items-report-button" to={reportPath}>
              {reportButtonLabel}
            </Link>
          </section>
        )}
      </div>
    </main>
  )
}

export function MyLostItemsPage() {
  return <MyReportedItemsPage type="lost" />
}

export function MyFoundItemsPage() {
  return <MyReportedItemsPage type="found" />
}

export default MyReportedItemsPage
