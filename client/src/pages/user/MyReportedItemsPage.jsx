import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ItemCard from '../../components/items/ItemCard.jsx'
import ItemIconDefinitions from '../../components/items/ItemIconDefinitions.jsx'
import { toItemViewModel } from '../../components/items/itemPresentation.js'
import useCategories from '../../hooks/useCategories.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import { listMyItems } from '../../services/api/itemsService.js'

const ITEMS_PER_PAGE = 12

function MyReportedItemsPage({ type }) {
  const isLost = type === 'lost'
  const itemType = isLost ? 'lost' : 'found'
  const itemTitle = isLost ? 'My Lost Items' : 'My Found Items'
  const reportPath = isLost ? '/report-item' : '/report-found-item'
  const reportButtonLabel = isLost ? 'Report Lost Item' : 'Report Found Item'
  const keywordId = `my-${itemType}-keyword`
  const categoryId = `my-${itemType}-category`
  const locationId = `my-${itemType}-location`
  const emptyTitleId = `my-${itemType}-items-empty-title`
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const [page, setPage] = useState(1)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [resource, setResource] = useState(null)
  const {
    categories,
    error: categoryLoadError,
    isLoading: isLoadingCategories,
    refetch: reloadCategories,
  } = useCategories()
  const requestKey = JSON.stringify([
    itemType,
    keyword,
    category,
    location,
    page,
    reloadVersion,
  ])
  const isLoading = resource?.key !== requestKey
  const result = resource?.key === requestKey ? resource : null
  const items = result?.items ?? []
  const pagination = result?.pagination ?? {
    page,
    limit: ITEMS_PER_PAGE,
    total: 0,
    totalPages: 0,
  }
  const loadError = result?.error ?? ''
  const pageCount = Math.max(1, pagination.totalPages)

  useDashboardPageMetadata(
    `${itemTitle} | Smart Campus Lost & Found`,
    [
      'lost-items-page',
      'my-lost-items-page',
      ...(isLost ? [] : ['found-items-page']),
    ],
  )

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const safeKeyword = keyword
      .replace(/[^A-Za-z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    const safeLocation = location
      .replace(/[^A-Za-z0-9\s,.'#/-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    listMyItems(
      {
        type: itemType,
        page,
        limit: ITEMS_PER_PAGE,
        keyword: safeKeyword || undefined,
        category: category || undefined,
        location: safeLocation || undefined,
      },
      { signal: controller.signal },
    )
      .then((response) => {
        if (!active) {
          return
        }
        setResource({
          key: requestKey,
          items: Array.isArray(response?.items)
            ? response.items.map((item, index) =>
                toItemViewModel(item, index, { isOwner: true }),
              )
            : [],
          pagination: response?.pagination ?? {
            page,
            limit: ITEMS_PER_PAGE,
            total: 0,
            totalPages: 0,
          },
          error: '',
        })
      })
      .catch((error) => {
        if (!active || error?.code === 'REQUEST_ABORTED') {
          return
        }
        setResource({
          key: requestKey,
          items: [],
          pagination: {
            page,
            limit: ITEMS_PER_PAGE,
            total: 0,
            totalPages: 0,
          },
          error: error?.message || 'Your reports could not be loaded.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [category, itemType, keyword, location, page, reloadVersion, requestKey])

  useEffect(() => {
    document.title = `${itemTitle} | Smart Campus Lost & Found`
  }, [itemTitle])

  const clearFilters = () => {
    setKeyword('')
    setCategory('')
    setLocation('')
    setPage(1)
  }

  const updateFilter = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  return (
    <main className="dashboard-main my-lost-items-main">
      <section
        className="my-lost-items-hero"
        aria-labelledby={`${itemType}-items-heading`}
      >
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
            Review your submitted {itemType} reports, their photos, and current
            review status.
          </p>
        </div>
      </section>

      <div className="my-lost-items-content">
        <form
          className="lost-items-filters my-lost-items-filters"
          onSubmit={(event) => {
            event.preventDefault()
            setKeyword((currentKeyword) => currentKeyword.trim())
            setPage(1)
          }}
          role="search"
          aria-label={`Search your ${itemType} item reports`}
        >
          <div className="lost-items-keyword">
            <label className="lost-items-keyword-field">
              <span className="lost-items-visually-hidden">Search by keyword</span>
              <svg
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
              <input
                id={keywordId}
                name="keyword"
                type="search"
                value={keyword}
                onChange={updateFilter(setKeyword)}
                placeholder="Search by keyword..."
                autoComplete="off"
              />
            </label>
            <button
              className="lost-items-search-button"
              type="submit"
              aria-label={`Search your ${itemType} reports`}
            >
              Search
            </button>
          </div>
          <label className="lost-items-select-field">
            <span className="lost-items-visually-hidden">Filter by category</span>
            <select
              id={categoryId}
              name="category"
              value={category}
              onChange={updateFilter(setCategory)}
              disabled={isLoadingCategories || Boolean(categoryLoadError)}
            >
              <option value="">All Categories</option>
              {categories.map(({ id, name }) => (
                <option value={name} key={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {categoryLoadError && (
            <p className="my-report-category-error" role="alert">
              Categories could not be loaded.{' '}
              <button type="button" onClick={reloadCategories}>Try again</button>
            </p>
          )}
          <label className="lost-items-location-field">
            <span className="lost-items-visually-hidden">Filter by location</span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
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
              onChange={updateFilter(setLocation)}
              placeholder="Filter by location..."
              autoComplete="off"
            />
          </label>
        </form>

        <p className="my-reported-items-count" role="status" aria-live="polite">
          {isLoading
            ? 'Loading your reports...'
            : `Showing ${items.length} of ${pagination.total} ${itemType} reports.`}
        </p>
        {loadError ? (
          <div className="lost-items-load-error" role="alert">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadVersion((version) => version + 1)}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <ItemIconDefinitions />
            {items.length > 0 ? (
              <section
                className="recent-lost-boxes lost-items-grid my-reported-items-grid"
                aria-label={`Your ${itemType} reports`}
                aria-busy={isLoading}
              >
                {items.map((item) => (
                  <ItemCard
                    item={item}
                    kind={itemType}
                    isOwner
                    to={`/my-reports/${encodeURIComponent(item.id)}?type=${itemType}`}
                    key={item.id}
                  />
                ))}
              </section>
            ) : (
              <section className="my-lost-items-empty" aria-labelledby={emptyTitleId}>
                <h2 id={emptyTitleId}>
                  {isLoading
                    ? 'Loading your reports'
                    : pagination.total > 0
                      ? `No matching ${itemType} reports`
                      : `You have not submitted any ${itemType} reports yet`}
                </h2>
                {!isLoading && (
                  <>
                    <p className="my-lost-items-empty-description" role="status">
                      {pagination.total > 0
                        ? 'Try changing your search or filters.'
                        : 'Reports you submit will appear here with their review status.'}
                    </p>
                    {pagination.total > 0 && (
                      <button
                        className="my-lost-items-clear-button"
                        type="button"
                        onClick={clearFilters}
                      >
                        Clear filters
                      </button>
                    )}
                    <Link className="my-lost-items-report-button" to={reportPath}>
                      {reportButtonLabel}
                    </Link>
                  </>
                )}
              </section>
            )}
            {pageCount > 1 && (
              <nav
                className="lost-items-pagination"
                aria-label={`${itemTitle} pagination`}
              >
                <button
                  className="lost-items-previous-page"
                  type="button"
                  aria-label="Previous page"
                  disabled={isLoading || page === 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </button>
                <span aria-live="polite">
                  Page {page} of {pageCount}
                </span>
                <button
                  className="lost-items-next-page"
                  type="button"
                  aria-label="Next page"
                  disabled={isLoading || page === pageCount}
                  onClick={() =>
                    setPage((current) => Math.min(pageCount, current + 1))
                  }
                >
                  Next
                </button>
              </nav>
            )}
          </>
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
