import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Reveal from '../common/Reveal.jsx'
import ItemCard from './ItemCard.jsx'
import '../../styles/item-pages.css'

const ITEMS_PER_PAGE = 12
const PAGE_COUNT = 3
const SEARCH_ALIASES = new Map([['electric', 'electronics']])

function normalizeSearchText(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function createListingCards(items) {
  return Array.from({ length: ITEMS_PER_PAGE * PAGE_COUNT }, (_, index) => {
    const pageIndex = Math.floor(index / ITEMS_PER_PAGE)
    const itemIndex = index % ITEMS_PER_PAGE
    const sourceIndex = (itemIndex + pageIndex) % items.length

    return {
      item: items[sourceIndex],
      page: pageIndex + 1,
      key: `${pageIndex + 1}-${itemIndex}`,
    }
  })
}

function ItemIconDefinitions() {
  return (
    <svg
      className="lost-items-icon-definitions"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <symbol id="lost-icon-location" viewBox="0 0 24 24">
        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </symbol>
      <symbol id="lost-icon-calendar" viewBox="0 0 24 24">
        <rect x="3" y="4" width="18" height="17" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </symbol>
      <symbol id="lost-icon-category" viewBox="0 0 24 24">
        <path d="M20.59 13.41 13.4 20.6a2 2 0 0 1-2.82 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
        <path d="M7 7h.01" />
      </symbol>
      <symbol id="lost-icon-views" viewBox="0 0 24 24">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </symbol>
      <symbol id="lost-icon-arrow" viewBox="0 0 24 24">
        <path d="M7 17 17 7M7 7h10v10" />
      </symbol>
      <symbol id="lost-icon-left" viewBox="0 0 24 24">
        <path d="m15 18-6-6 6-6" />
      </symbol>
      <symbol id="lost-icon-right" viewBox="0 0 24 24">
        <path d="m9 18 6-6-6-6" />
      </symbol>
      <symbol id="lost-icon-help" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" />
        <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
        <path d="M12 17h.01" />
      </symbol>
      <symbol id="lost-icon-browse" viewBox="0 0 24 24">
        <path d="M5 12h14M12 5l7 7-7 7" />
      </symbol>
      <symbol id="found-icon-lock" viewBox="0 0 24 24">
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
      </symbol>
    </svg>
  )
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
        If you see your lost item in the Found Items directory, you can submit a
        claim with proof of ownership. Our admin team will review and approve
        verified claims.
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
        Browse the Lost Items directory to see reports from students and check
        whether a possible match has been found on campus.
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

function ItemListingPage({ items, kind, categories }) {
  const isFound = kind === 'found'
  const title = isFound ? 'Found Items Directory' : 'Lost Items Directory'
  const cards = useMemo(() => createListingCards(items), [items])
  const pageRootRef = useRef(null)
  const gridRef = useRef(null)
  const paginationNavigation = useRef(false)
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState('')
  const [location, setLocation] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    document.title = `${title} | Smart Campus Lost & Found`
  }, [title])

  const matchingCards = cards.filter(({ item, page }) => {
    if (page !== currentPage) {
      return false
    }

    const keywordTerms = normalizeSearchText(keyword).split(' ').filter(Boolean)
    const categoryValue = normalizeSearchText(category)
    const locationTerms = normalizeSearchText(location).split(' ').filter(Boolean)
    const itemLocation = normalizeSearchText(item.location)
    const searchableText = normalizeSearchText(
      [
        item.title,
        item.description,
        itemLocation,
        item.date,
        item.category,
        item.status,
      ].join(' '),
    )
    const matchesKeyword = keywordTerms.every((term) => {
      const alias = SEARCH_ALIASES.get(term)
      return (
        searchableText.includes(term) ||
        Boolean(alias && searchableText.includes(alias))
      )
    })
    const matchesCategory =
      !categoryValue || normalizeSearchText(item.category) === categoryValue
    const matchesLocation = locationTerms.every((term) =>
      itemLocation.includes(term),
    )

    return matchesKeyword && matchesCategory && matchesLocation
  })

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
    if (nextPage < 1 || nextPage > PAGE_COUNT) {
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
                    ? 'Browse items found across campus and check whether they are still available to claim.'
                    : 'Explore items reported missing across campus.'}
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
                Report {isFound ? 'Found' : 'Lost'} Item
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
              >
                <option value="">All Categories</option>
                {categories.map((option) => (
                  <option value={option} key={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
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
              {cards.map(({ item, page, key }) => {
                const hidden =
                  page !== currentPage ||
                  !matchingCards.some((card) => card.key === key)

                return (
                  <ItemCard
                    item={item}
                    kind={kind}
                    hidden={hidden}
                    key={key}
                  />
                )
              })}
            </div>
            <Reveal
              as="p"
              className="lost-items-empty-state"
              role="status"
              hidden={matchingCards.length > 0}
            >
              No {isFound ? 'found' : 'lost'} items match your filters.
            </Reveal>

            <Reveal
              as="nav"
              className="lost-items-pagination"
              aria-label={isFound ? 'Found items pagination' : 'Pagination'}
            >
              <button
                className="lost-items-previous-page"
                type="button"
                aria-label="Previous page"
                disabled={currentPage === 1}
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
                Page {currentPage} of {PAGE_COUNT}
              </span>
              <button
                className="lost-items-next-page"
                type="button"
                aria-label="Next page"
                disabled={currentPage === PAGE_COUNT}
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

            <Reveal as="div" revealType="scroll">
              {isFound ? <FoundItemsHelp /> : <LostItemsHelp />}
            </Reveal>
          </section>
        </section>
      </div>
    </div>
  )
}

export default ItemListingPage
