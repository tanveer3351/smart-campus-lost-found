import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { foundItems } from '../../data/items.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const claimExamples = [
  {
    id: 'preview-claim-1',
    itemId: 'wireless-gaming-mouse',
    status: 'Under review',
    submittedAt: '2026-11-18',
    submittedLabel: '18 Nov 2026',
  },
  {
    id: 'preview-claim-2',
    itemId: 'hp-usb-drive',
    status: 'Approved',
    submittedAt: '2026-11-12',
    submittedLabel: '12 Nov 2026',
  },
  {
    id: 'preview-claim-3',
    itemId: 'pink-steel-water-bottle',
    status: 'Needs information',
    submittedAt: '2026-11-08',
    submittedLabel: '08 Nov 2026',
  },
  {
    id: 'preview-claim-4',
    itemId: 'wireless-earbuds-case',
    status: 'Rejected',
    submittedAt: '2026-11-02',
    submittedLabel: '02 Nov 2026',
  },
]

const sampleClaims = claimExamples.map((claim) => {
  const item = foundItems.find((candidate) => candidate.id === claim.itemId)
  if (!item) {
    throw new Error(`Sample claim references an unknown found item: ${claim.itemId}`)
  }

  return {
    ...claim,
    item,
    statusClass: `is-${claim.status.toLocaleLowerCase().replace(/\s+/g, '-')}`,
  }
})

const statusOptions = [
  { value: 'all', label: 'All statuses' },
  { value: 'Under review', label: 'Under review' },
  { value: 'Needs information', label: 'Needs information' },
  { value: 'Approved', label: 'Approved' },
  { value: 'Rejected', label: 'Rejected' },
]

const sortOptions = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'item-asc', label: 'Item name A-Z' },
  { value: 'item-desc', label: 'Item name Z-A' },
]

function ClaimsDropdown({
  id,
  label,
  options,
  value,
  onChange,
  sort = false,
  isOpen,
  onOpenChange,
}) {
  const selectedOption = options.find((option) => option.value === value)

  return (
    <details
      className={`claims-dropdown${sort ? ' claims-sort-dropdown' : ''}`}
      open={isOpen}
      onToggle={(event) => {
        const nextOpen = event.currentTarget.open
        if (nextOpen !== isOpen) {
          onOpenChange(nextOpen ? id : null)
        }
      }}
    >
      <summary className="claims-control" aria-label={label}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {sort ? (
            <path d="M8 4v15m0 0-4-4m4 4 4-4M16 20V5m0 0-4 4m4-4 4 4" />
          ) : (
            <path d="M4 5h16l-6.5 7.5V19l-3 1v-7.5L4 5Z" />
          )}
        </svg>
        <span className="claims-control-label">{selectedOption.label}</span>
        <svg
          className="claims-control-chevron"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="claims-menu" role="group" aria-label={`${label} options`}>
        {options.map((option) => (
          <button
            className={`claims-menu-option${value === option.value ? ' is-selected' : ''}`}
            type="button"
            aria-pressed={value === option.value}
            key={option.value}
            onClick={() => {
              onChange(option.value)
              onOpenChange(null)
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </details>
  )
}

function MyClaimsPage() {
  useDashboardPageMetadata('My Claims | Smart Campus Lost & Found', ['claims-page'])

  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState('all')
  const [sortOrder, setSortOrder] = useState('newest')
  const [openDropdown, setOpenDropdown] = useState(null)

  const visibleClaims = useMemo(() => {
    const query = keyword.trim().toLocaleLowerCase()
    const filteredClaims = sampleClaims.filter((claim) => {
      const searchableText = [
        claim.item.title,
        claim.item.location,
        claim.item.category,
        claim.item.description,
        claim.status,
        claim.submittedLabel,
      ]
        .join(' ')
        .toLocaleLowerCase()

      return (
        (!query || searchableText.includes(query)) &&
        (status === 'all' || claim.status === status)
      )
    })

    return filteredClaims.sort((first, second) => {
      if (sortOrder === 'item-asc') {
        return first.item.title.localeCompare(second.item.title)
      }
      if (sortOrder === 'item-desc') {
        return second.item.title.localeCompare(first.item.title)
      }
      return sortOrder === 'newest'
        ? second.submittedAt.localeCompare(first.submittedAt)
        : first.submittedAt.localeCompare(second.submittedAt)
    })
  }, [keyword, sortOrder, status])

  const clearFilters = () => {
    setKeyword('')
    setStatus('all')
    setSortOrder('newest')
    setOpenDropdown(null)
  }

  return (
    <main className="dashboard-main claims-main">
      <div className="claims-content">
        <header className="claims-header">
          <div className="claims-heading">
            <span className="claims-heading-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
            </span>
            <span>
              <h1>My Claims</h1>
              <p>Example claim records for frontend preview</p>
            </span>
          </div>
          <div className="claims-toolbar" role="group" aria-label="Search and claim controls">
            <label className="claims-search-field">
              <span className="claims-visually-hidden">Search claims</span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <input
                type="search"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="Search claims"
                aria-describedby="claim-data-note"
              />
            </label>
            <ClaimsDropdown
              id="status"
              label="Filter claims by status"
              options={statusOptions}
              value={status}
              onChange={setStatus}
              isOpen={openDropdown === 'status'}
              onOpenChange={setOpenDropdown}
            />
            <ClaimsDropdown
              id="sort"
              label="Sort claims"
              options={sortOptions}
              value={sortOrder}
              onChange={setSortOrder}
              sort
              isOpen={openDropdown === 'sort'}
              onOpenChange={setOpenDropdown}
            />
          </div>
        </header>

        <p className="preview-unavailable-note" id="claim-data-note" role="note">
          These example claims are not associated with your account. Their statuses are
          illustrative only; no claim is submitted, approved, rejected, or updated by this page.
        </p>

        <p className="claims-results-count" role="status" aria-live="polite">
          Showing {visibleClaims.length} of {sampleClaims.length} sample claims.
        </p>

        {visibleClaims.length > 0 ? (
          <section className="claims-results" aria-label="Sample claim records">
            {visibleClaims.map((claim) => (
              <article className="claims-card" key={claim.id}>
                <div className="claims-card-details">
                  <div className="claims-card-badges">
                    <span className="claims-preview-badge">PREVIEW</span>
                    <span className={`claims-status-pill ${claim.statusClass}`}>
                      {claim.status}
                    </span>
                  </div>
                  <h2>{claim.item.title}</h2>
                  <p className="claims-item-location">
                    {claim.item.category} <span aria-hidden="true">·</span>{' '}
                    {claim.item.location}
                  </p>
                  <dl className="claims-card-meta">
                    <div>
                      <dt>Submitted</dt>
                      <dd>
                        <time dateTime={claim.submittedAt}>{claim.submittedLabel}</time>
                      </dd>
                    </div>
                    <div>
                      <dt>Item status</dt>
                      <dd>{claim.item.status}</dd>
                    </div>
                  </dl>
                </div>
                <Link
                  className="claims-item-link"
                  to={`/found-item-details?item=${encodeURIComponent(claim.item.id)}`}
                >
                  View sample item
                </Link>
              </article>
            ))}
          </section>
        ) : (
          <section
            className="claims-empty-state"
            role="status"
            aria-labelledby="claims-empty-title"
          >
            <span className="claims-empty-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
            </span>
            <h2 id="claims-empty-title">No sample claims match your search</h2>
            <p>Try changing the search term or claim status.</p>
            <button className="claims-clear-button" type="button" onClick={clearFilters}>
              Clear search and filters
            </button>
          </section>
        )}
      </div>
    </main>
  )
}

export default MyClaimsPage
