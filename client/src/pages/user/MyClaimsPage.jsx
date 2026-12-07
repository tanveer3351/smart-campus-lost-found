import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import {
  listMyClaims,
  respondToClaim,
  withdrawClaim,
} from '../../services/api/claimsService.js'
import '../../styles/claims-admin.css'

const pageSize = 12
const statusOptions = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'under_review', label: 'Under review' },
  { value: 'needs_information', label: 'Needs information' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

function formatStatus(value) {
  return String(value || 'unknown')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function statusClass(value) {
  return String(value || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
}

function MyClaimsPage() {
  useDashboardPageMetadata('My Claims | Smart Campus Lost & Found', ['claims-page'])

  const [pagination, setPagination] = useState({
    page: 1,
    limit: pageSize,
    total: 0,
    totalPages: 0,
  })
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [keyword, setKeyword] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)
  const [resource, setResource] = useState(null)
  const [pendingClaimId, setPendingClaimId] = useState('')
  const [responseDrafts, setResponseDrafts] = useState({})
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const actionLock = useRef(false)
  const requestKey = JSON.stringify([page, status, reloadVersion])
  const isLoading = resource?.key !== requestKey
  const loaded = resource?.key === requestKey ? resource : null
  const loadError = loaded?.error || ''
  const allClaims = loaded?.claims || []
  const query = keyword.trim().toLocaleLowerCase()
  const visibleClaims = allClaims.filter((claim) => {
    const item = claim.item
    const searchable = [
      item?.title,
      item?.location,
      item?.category?.name,
      claim.details,
      claim.status,
      claim.reviewNote,
      claim.createdAt,
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase()
    return !query || searchable.includes(query)
  })
  const hasActiveFilters = Boolean(query || status)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    listMyClaims(
      { page, limit: pageSize, ...(status ? { status } : {}) },
      { signal: controller.signal },
    )
      .then((result) => {
        if (!active) {
          return
        }
        setResource({
          key: requestKey,
          claims: Array.isArray(result?.claims) ? result.claims : [],
          pagination: result?.pagination || {
            page,
            limit: pageSize,
            total: 0,
            totalPages: 0,
          },
          error: '',
        })
        setPagination(
          result?.pagination || {
            page,
            limit: pageSize,
            total: 0,
            totalPages: 0,
          },
        )
      })
      .catch((error) => {
        if (!active || error?.code === 'REQUEST_ABORTED') {
          return
        }
        setResource({
          key: requestKey,
          claims: [],
          error: error?.message || 'Your claims could not be loaded.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [page, reloadVersion, requestKey, status])

  useEffect(() => {
    document.title = 'My Claims | Smart Campus Lost & Found'
  }, [])

  const refreshClaims = () => setReloadVersion((version) => version + 1)

  const performAction = async (claim, action) => {
    if (actionLock.current) {
      return
    }
    actionLock.current = true
    setPendingClaimId(claim.id)
    setNotice('')
    setActionError('')
    try {
      if (action === 'withdraw') {
        await withdrawClaim(claim.id)
        setNotice('Your claim was withdrawn.')
      } else {
        const details = responseDrafts[claim.id]?.trim() || ''
        if (!details) {
          setActionError('Add the requested information before submitting.')
          return
        }
        await respondToClaim(claim.id, { details })
        setNotice('Your additional information was sent for review.')
        setResponseDrafts((drafts) => ({ ...drafts, [claim.id]: '' }))
      }
      refreshClaims()
    } catch (error) {
      setActionError(error?.message || 'The claim could not be updated.')
    } finally {
      actionLock.current = false
      setPendingClaimId('')
    }
  }

  const pageCount = Math.max(1, pagination.totalPages || 0)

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
              <p>Track claim decisions and respond to requests for information.</p>
            </span>
          </div>
          <div className="claims-toolbar" role="group" aria-label="Search and claim filters">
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
              />
            </label>
            <label className="claims-status-filter">
              <span className="claims-visually-hidden">Filter by claim status</span>
              <select
                value={status}
                onChange={(event) => {
                  setPage(1)
                  setStatus(event.target.value)
                }}
              >
                {statusOptions.map((option) => (
                  <option value={option.value} key={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        <p className="claims-results-count" role="status" aria-live="polite">
          {isLoading
            ? 'Loading your claims...'
            : `Showing ${visibleClaims.length} of ${pagination.total} claims.`}
        </p>

        {notice && <p className="claim-feedback-success" role="status">{notice}</p>}
        {actionError && <p className="claim-feedback-error" role="alert">{actionError}</p>}

        {isLoading ? (
          <section className="claims-empty-state claims-loading-state" role="status">
            <span className="claims-loading-indicator" aria-hidden="true" />
            <h2>Loading your claims</h2>
            <p>Your latest claim updates will appear here.</p>
          </section>
        ) : loadError ? (
          <section className="claims-empty-state claims-error-state" role="alert">
            <span className="claims-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 9v4m0 4h.01" />
                <path d="M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3l-7.5-13a2 2 0 0 0-3.4-.1Z" />
              </svg>
            </span>
            <h2>Claims could not be loaded</h2>
            <p>{loadError}</p>
            <button className="claims-clear-button" type="button" onClick={refreshClaims}>
              Try again
            </button>
          </section>
        ) : visibleClaims.length > 0 ? (
          <section
            className="claims-results"
            aria-label="Your claims"
            aria-busy={isLoading}
          >
            {visibleClaims.map((claim) => {
              const claimStatus = claim.status || 'pending'
              const canWithdraw =
                claimStatus === 'pending' || claimStatus === 'needs_information'
              const needsInformation = claimStatus === 'needs_information'
              const item = claim.item
              const reportType = item?.reportType || 'found'
              const reportStatus = item?.status || 'unavailable'
              const detailPath =
                item?.reportType === 'found'
                  ? `/found-item-details?item=${encodeURIComponent(item.id)}`
                  : item
                    ? `/lost-item-details?item=${encodeURIComponent(item.id)}`
                    : ''

              return (
                <article className="claims-card" key={claim.id}>
                  <div className="claims-card-media">
                    {item?.photoUrl && (
                      <img
                        className="claims-card-photo"
                        src={item.photoUrl}
                        alt={`${item.title || 'Claimed item'}`}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.hidden = true
                          const fallback = event.currentTarget.nextElementSibling
                          if (fallback) {
                            fallback.hidden = false
                          }
                        }}
                      />
                    )}
                    <div
                      className="claims-card-photo-fallback"
                      hidden={Boolean(item?.photoUrl)}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="16" rx="2" />
                        <circle cx="8.5" cy="9" r="1.5" />
                        <path d="m21 15-5-5L5 20" />
                      </svg>
                      <span>{item ? 'No item photo' : 'Item unavailable'}</span>
                    </div>
                    {item && (
                      <div className="claims-card-item-flags" aria-label="Item type and report status">
                        <span className={`claims-item-type-flag is-${statusClass(reportType)}`}>
                          {formatStatus(reportType)}
                        </span>
                        <span className={`claims-item-report-flag is-${statusClass(reportStatus)}`}>
                          {formatStatus(reportStatus)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="claims-card-details">
                    <div className="claims-card-badges">
                      <span
                        className={`claims-status-pill is-${statusClass(claimStatus)}`}
                        aria-label={`Claim status: ${formatStatus(claimStatus)}`}
                      >
                        {formatStatus(claimStatus)}
                      </span>
                    </div>
                    <h2>{item?.title || 'Report no longer publicly available'}</h2>
                    {item && (
                      <p className="claims-item-location">
                        {item.category?.name || 'Uncategorized'}
                        {item.location ? ` · ${item.location}` : ''}
                      </p>
                    )}
                    <dl className="claims-card-meta">
                      <div>
                        <dt>Submitted</dt>
                        <dd><time dateTime={claim.createdAt}>{formatDate(claim.createdAt)}</time></dd>
                      </div>
                      <div>
                        <dt>Report status</dt>
                        <dd>{formatStatus(item?.status || 'unavailable')}</dd>
                      </div>
                    </dl>
                    {claim.reviewNote && (
                      <p className="claim-review-note">
                        <strong>Review note:</strong> {claim.reviewNote}
                      </p>
                    )}
                    {claim.status === 'approved' && item?.status === 'claimed' && (
                      <p className="claim-recovery-note" role="status">
                        Your claim was approved. An administrator will update the report when the
                        item handover is complete.
                      </p>
                    )}
                    {needsInformation && (
                      <form
                        className="claim-response-form"
                        onSubmit={(event) => {
                          event.preventDefault()
                          void performAction(claim, 'respond')
                        }}
                      >
                        <label htmlFor={`claim-response-${claim.id}`}>
                          Additional information
                        </label>
                        <textarea
                          id={`claim-response-${claim.id}`}
                          maxLength={3000}
                          required
                          value={responseDrafts[claim.id] || ''}
                          onChange={(event) =>
                            setResponseDrafts((drafts) => ({
                              ...drafts,
                              [claim.id]: event.target.value,
                            }))
                          }
                          placeholder="Provide the information requested by the reviewer."
                        />
                        <button
                          className="claim-action-button"
                          type="submit"
                          disabled={pendingClaimId === claim.id}
                        >
                          {pendingClaimId === claim.id ? 'Submitting...' : 'Send information'}
                        </button>
                      </form>
                    )}
                  </div>
                  <div className="claims-card-actions">
                    {detailPath && (
                      <Link className="claims-item-link" to={detailPath}>
                        View item
                      </Link>
                    )}
                    {canWithdraw && (
                      <button
                        className="claim-action-button is-secondary"
                        type="button"
                        disabled={pendingClaimId === claim.id}
                        onClick={() => void performAction(claim, 'withdraw')}
                      >
                        {pendingClaimId === claim.id ? 'Updating...' : 'Withdraw claim'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        ) : (
          <section
            className={`claims-empty-state${hasActiveFilters ? '' : ' is-no-claims'}`}
            role="status"
          >
            <span className="claims-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                {hasActiveFilters ? (
                  <>
                    <circle cx="10.8" cy="10.8" r="6.8" />
                    <path d="m16 16 4.5 4.5" />
                  </>
                ) : (
                  <>
                    <path d="M4 5.5h16v13H4z" />
                    <path d="M8 9h8M8 12h5" />
                    <path d="m15.5 16 1.5 1.5 3-3" />
                  </>
                )}
              </svg>
            </span>
            <span className="claims-empty-eyebrow">
              {hasActiveFilters ? 'Search results' : 'Claim activity'}
            </span>
            <h2>
              {hasActiveFilters
                ? 'No claims match your filters'
                : 'No claims yet'}
            </h2>
            <p>
              {hasActiveFilters
                ? 'Try a different search or status, or clear your filters to see all claims.'
                : 'When you claim a found item, you can follow its review and respond to the reviewer here.'}
            </p>
            {hasActiveFilters ? (
              <button
                className="claims-clear-button"
                type="button"
                onClick={() => {
                  setKeyword('')
                  setStatus('')
                  setPage(1)
                }}
              >
                Clear filters
              </button>
            ) : (
              <Link className="claims-item-link is-primary" to="/found-items">
                Browse found items
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </Link>
            )}
            {!hasActiveFilters && (
              <span className="claims-empty-note">
                Your claim updates and reviewer notes will appear here.
              </span>
            )}
          </section>
        )}

        {!loadError && pageCount > 1 && (
          <nav className="claims-pagination" aria-label="Claims pagination">
            <button
              type="button"
              disabled={isLoading || page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>
            <span aria-live="polite">Page {page} of {pageCount}</span>
            <button
              type="button"
              disabled={isLoading || page >= pageCount}
              onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  )
}

export default MyClaimsPage
