import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Reveal from '../common/Reveal.jsx'
import ItemCard from './ItemCard.jsx'
import ItemIconDefinitions from './ItemIconDefinitions.jsx'
import { toItemViewModel } from './itemPresentation.js'
import useCategories from '../../hooks/useCategories.js'
import { listItems } from '../../services/api/itemsService.js'
import '../../styles/item-pages.css'

const ITEMS_PER_PAGE = 12
const SEARCH_ALIASES = new Map([['electric', 'electronics']])

function normalizeSearchText(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function LostItemsHelp() {
  return (
    <aside className="lost-items-help">
      <h2>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <use href="#lost-icon-help" />
        </svg>
        Found something that&apos;s yours?
      </h2>
      <p>
        Browse approved found-item reports. Sign in on an item page to submit a
        claim for review.
      </p>
      <Link to="/found-items">
        Browse Found Items
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <use href="#lost-icon-browse" />
        </svg>
      </Link>
    </aside>
  )
}

function FoundItemsHelp() {
  return (
    <aside className="lost-items-help">
      <h2>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <use href="#lost-icon-help" />
        </svg>
        Lost something recently?
      </h2>
      <p>
        Browse approved lost-item reports. Automated matching is not available
        yet.
      </p>
      <Link to="/lost-items">
        Browse Lost Items
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <use href="#lost-icon-browse" />
        </svg>
      </Link>
    </aside>
  )
}

function ItemListingPage({ kind }) {
  const isFound = kind === 'found'
  const title = isFound ? 'Found Items Directory' : 'Lost Items Directory'
  const pageRootRef = useRef(null)
  const gridRef = useRef(null)
  const paginationNavigation = useRef(false)
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: ITEMS_PER_PAGE,
    total: 0,
    totalPages: 0,
  })
  const [loadState, setLoadState] = useState(null)
  const [reloadVersion, setReloadVersion] = useState(0)
  const {
    categories,
    error: categoryLoadError,
    isLoading: isLoadingCategories,
    refetch: reloadCategories,
  } = useCategories()
  const requestKey = JSON.stringify([
    kind,
    currentPage,
    keyword,
    category,
    location,
    reloadVersion,
  ])
  const isLoading = loadState?.key !== requestKey
  const loadError =
    loadState?.key === requestKey ? loadState.error : ''
  const pageCount = Math.max(1, pagination.totalPages)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    const safeKeyword = normalizeSearchText(keyword)
      .replace(/[^a-z0-9 -]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .map((term) => SEARCH_ALIASES.get(term) ?? term)
      .join(' ')
    const safeLocation = location
      .replace(/[^A-Za-z0-9\s,.'#/-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    listItems(
      {
        type: kind,
        page: currentPage,
        limit: ITEMS_PER_PAGE,
        keyword: safeKeyword || undefined,
        category: category || undefined,
        location: safeLocation || undefined,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        if (!active) {
          return
        }
        setItems(
          Array.isArray(result?.items)
            ? result.items.map((item, index) => toItemViewModel(item, index))
            : [],
        )
        setPagination(result?.pagination ?? {
          page: currentPage,
          limit: ITEMS_PER_PAGE,
          total: 0,
          totalPages: 0,
        })
        setLoadState({ key: requestKey, error: '' })
      })
      .catch((error) => {
        if (!active || error?.code === 'REQUEST_ABORTED') {
          return
        }
        setItems([])
        setLoadState({
          key: requestKey,
          error: error?.message || 'Item reports could not be loaded.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [category, currentPage, kind, keyword, location, reloadVersion, requestKey])

  useEffect(() => {
    document.title = `${title} | Smart Campus Lost & Found`
  }, [title])

  useEffect(() => {
    if (!paginationNavigation.current) {
      return
    }

    paginationNavigation.current = false
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    if (!reducedMotion && gridRef.current) {
      gridRef.current
        .querySelectorAll('.lost-items-card:not([hidden])')
        .forEach((card, index) => {
          card.getAnimations().forEach((animation) => animation.cancel())
          card.animate(
            [
              {
                opacity: 0,
                transform: 'translateY(36px) scale(0.94)',
                filter: 'blur(3px)',
              },
              {
                opacity: 1,
                transform: 'translateY(0) scale(1)',
                filter: 'blur(0)',
              },
            ],
            {
              duration: 600,
              delay: (index % ITEMS_PER_PAGE) * 40,
              easing: 'ease-out',
            },
          )
        })
    }

    const navbar = document.querySelector('.navbar')
    const navbarBottom = navbar ? navbar.getBoundingClientRect().bottom : 0
    const filterForm = pageRootRef.current?.querySelector('.lost-items-filters')
    if (!filterForm) {
      return
    }
    const filtersTop =
      window.scrollY + filterForm.getBoundingClientRect().top

    window.scrollTo({
      top: Math.max(0, filtersTop - navbarBottom - 12),
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }, [currentPage])

  const updateFilter = (setter) => (event) => {
    setter(event.target.value)
    setCurrentPage(1)
  }

  const navigatePage = (nextPage) => {
    if (nextPage < 1 || nextPage > pageCount) {
      return
    }

    paginationNavigation.current = true
    setCurrentPage(nextPage)
  }

  return (
    <div
      className={`lost-items-page${isFound ? ' found-items-page' : ''}`}
      ref={pageRootRef}
    >
      <div className="lost-items-main">
        <section
          className="lost-items-hero"
          aria-labelledby={isFound ? 'found-items-heading' : 'lost-items-heading'}
        >
          <div className="lost-items-hero-content">
            <div className="lost-items-intro">
              <div className="lost-items-copy">
                <p className="lost-items-badge">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {isFound ? (
                      <>
                        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                        <path d="m9 12 2 2 4-4" />
                      </>
                    ) : (
                      <>
                        <path d="M10.3 3.9 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                        <path d="M12 9v4" />
                        <path d="M12 17h.01" />
                      </>
                    )}
                  </svg>
                  {isFound ? 'WAITING FOR OWNERS' : 'MISSING ITEMS'}
                </p>
                <h1 id={isFound ? 'found-items-heading' : 'lost-items-heading'}>
                  {title}
                </h1>
                <p className="lost-items-description">
                  {isFound
                    ? 'Browse approved reports of items waiting to be returned to their owners.'
                    : 'Explore approved reports for items reported missing.'}
                </p>
              </div>
              <Link
                className="lost-items-report-button"
                to={isFound ? '/report-found-item' : '/report-item'}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14" />
                  <path d="M5 12h14" />
                </svg>
                {isFound ? 'Report Item' : 'Report Lost Item'}
              </Link>
            </div>
          </div>
        </section>

        <section
          className="lost-items-content"
          aria-label={`${isFound ? 'Found' : 'Lost'} items directory`}
        >
          <Reveal
            as="form"
            className="lost-items-filters"
            role="search"
            action={isFound ? '/found-items' : '/lost-items'}
            method="get"
            onSubmit={(event) => {
              event.preventDefault()
              setCurrentPage(1)
            }}
          >
            <div className="lost-items-keyword">
              <label className="lost-items-keyword-field">
                <span className="lost-items-visually-hidden">
                  Search by keyword
                </span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
                <input
                  type="search"
                  name="keyword"
                  value={keyword}
                  onChange={updateFilter(setKeyword)}
                  placeholder={
                    isFound ? 'Search found items...' : 'Search by keyword...'
                  }
                />
              </label>
              <button
                className="lost-items-search-button"
                type="submit"
                aria-label={`Search ${isFound ? 'found' : 'lost'} items`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m22 2-7 20-4-9-9-4Z" />
                  <path d="M22 2 11 13" />
                </svg>
              </button>
            </div>
            <label className="lost-items-select-field">
              <span className="lost-items-visually-hidden">
                Filter by category
              </span>
              <select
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
              <p className="lost-items-category-error" role="alert">
                Categories could not be loaded.{' '}
                <button type="button" onClick={reloadCategories}>Try again</button>
              </p>
            )}
            <label className="lost-items-location-field">
              <span className="lost-items-visually-hidden">
                Filter by location
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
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
                type="search"
                name="location"
                value={location}
                onChange={updateFilter(setLocation)}
                placeholder="Filter by location..."
              />
            </label>
          </Reveal>

          <section
            className="lost-items-directory"
            aria-label={`${isFound ? 'Found' : 'Lost'} items`}
          >
            <ItemIconDefinitions />
            <div className="recent-lost-boxes lost-items-grid" ref={gridRef}>
              {items.map((item) => {
                return (
                  <ItemCard item={item} kind={kind} key={item.id} />
                )
              })}
            </div>
            <p className="lost-items-empty-state" role="status" hidden={!isLoading}>
              Loading approved {isFound ? 'found' : 'lost'} item reports...
            </p>
            {loadError && (
              <div className="lost-items-load-error" role="alert">
                <p>{loadError}</p>
                <button
                  type="button"
                  onClick={() => setReloadVersion((version) => version + 1)}
                >
                  Try again
                </button>
              </div>
            )}
            <Reveal
              as="p"
              className="lost-items-empty-state"
              role="status"
              hidden={isLoading || Boolean(loadError) || items.length > 0}
            >
              No approved {isFound ? 'found' : 'lost'} item reports match your
              filters.
            </Reveal>

            {pageCount > 1 && (
              <Reveal
                as="nav"
                className="lost-items-pagination"
                aria-label={isFound ? 'Found items pagination' : 'Pagination'}
              >
                <button
                  className="lost-items-previous-page"
                  type="button"
                  aria-label="Previous page"
                  disabled={isLoading || currentPage === 1}
                  onClick={() => navigatePage(currentPage - 1)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <use href="#lost-icon-left" />
                  </svg>
                </button>
                <span aria-live={isFound ? 'polite' : undefined}>
                  Page {currentPage} of {pageCount}
                </span>
                <button
                  className="lost-items-next-page"
                  type="button"
                  aria-label="Next page"
                  disabled={isLoading || currentPage === pageCount}
                  onClick={() => navigatePage(currentPage + 1)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <use href="#lost-icon-right" />
                  </svg>
                </button>
              </Reveal>
            )}

            <Reveal
              as="div"
              className="lost-items-help-wrap"
              revealType="scroll"
            >
              {isFound ? <FoundItemsHelp /> : <LostItemsHelp />}
            </Reveal>
          </section>
        </section>
      </div>
    </div>
  )
}

export default ItemListingPage
