import { useState } from 'react'
import { Link } from 'react-router-dom'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const categories = [
  'Electronics',
  'Books',
  'Clothing',
  'Keys',
  'ID Card',
  'Bag',
  'Jewelry',
  'Sports',
  'Other',
]

function PotentialMatchesPage() {
  useDashboardPageMetadata('Potential Matches | Smart Campus Lost & Found', [
    'potential-matches-page',
  ])

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const hasFilters = query.trim() !== '' || category !== ''

  return (
    <main className="dashboard-main potential-main">
      <div className="potential-content">
        <header className="potential-page-header">
          <nav className="potential-breadcrumb" aria-label="Breadcrumb">
            <Link to="/user-dashboard">DASHBOARD</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">POTENTIAL MATCHES</span>
          </nav>
          <div className="potential-heading-row">
            <span className="potential-heading-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" />
                <path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z" />
              </svg>
            </span>
            <div className="potential-title-copy">
              <h1>AI Potential Matches</h1>
              <p>Potential matches for your lost item reports.</p>
            </div>
          </div>
        </header>

        <form
          className="potential-filter-bar"
          id="potential-filter-form"
          role="search"
          aria-label="Search potential matches"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="potential-search-field">
            <span className="potential-visually-hidden">Search by item title or location</span>
            <svg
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
              id="potential-search"
              type="search"
              placeholder="Search matches by title or location..."
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <svg
            className="potential-filter-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 5h16l-6.5 7.5V19l-3 1v-7.5L4 5Z" />
          </svg>
          <label className="potential-category-field">
            <span className="potential-visually-hidden">Filter by category</span>
            <select
              id="potential-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((itemCategory) => (
                <option key={itemCategory}>{itemCategory}</option>
              ))}
            </select>
          </label>
        </form>

        <section className="potential-stats" aria-label="Potential match totals">
          <article className="potential-stat-card">
            <strong>0</strong>
            <span>TOTAL MATCHES</span>
          </article>
          <article className="potential-stat-card is-showing">
            <strong>0</strong>
            <span>SHOWING</span>
          </article>
          <article className="potential-stat-card is-categories">
            <strong>0</strong>
            <span>CATEGORIES</span>
          </article>
        </section>

        <section className="potential-empty-state" role="status" aria-live="polite">
          <span className="potential-empty-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" />
              <path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z" />
            </svg>
          </span>
          <h2 id="potential-empty-title">
            {hasFilters ? 'No matching results' : 'No matches yet'}
          </h2>
          <p id="potential-empty-description">
            {hasFilters
              ? 'No potential matches match your current search or category.'
              : 'Potential matches will appear here when matching data is available.'}
          </p>
        </section>
      </div>
    </main>
  )
}

export default PotentialMatchesPage
