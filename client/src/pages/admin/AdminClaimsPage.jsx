import { useEffect, useRef, useState } from 'react'
import {
  AdminPageHeading,
} from '../../components/admin/AdminPageElements.jsx'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import {
  completeItemRecovery,
  listAdminClaims,
  reviewAdminClaim,
} from '../../services/api/adminService.js'
import '../../styles/claims-admin.css'

const pageSize = 12
const statusOptions = [
  { value: '', label: 'All claim statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'under_review', label: 'Under review' },
  { value: 'needs_information', label: 'Needs information' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]
const decisionOptions = [
  { value: 'under_review', label: 'Mark under review' },
  { value: 'needs_information', label: 'Request information' },
  { value: 'approved', label: 'Approve claim' },
  { value: 'rejected', label: 'Reject claim' },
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

function AdminClaimsPage() {
  useDashboardPageMetadata('Claim Review | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 })
  const [resource, setResource] = useState(null)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [decisions, setDecisions] = useState({})
  const [notes, setNotes] = useState({})
  const [pendingClaimId, setPendingClaimId] = useState('')
  const [feedback, setFeedback] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const actionLock = useRef(false)
  const requestKey = JSON.stringify([page, status, reloadVersion])
  const isLoading = resource?.key !== requestKey
  const result = resource?.key === requestKey ? resource : null
  const loadError = result?.error || ''
  const visibleClaims = result?.claims || []
  const pageCount = Math.max(1, pagination.totalPages || 0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    listAdminClaims(
      { page, limit: pageSize, ...(status ? { status } : {}) },
      { signal: controller.signal },
    )
      .then((response) => {
        if (!active) {
          return
        }
        const nextPagination = response?.pagination || {
          total: 0,
          totalPages: 0,
        }
        setPagination(nextPagination)
        setResource({
          key: requestKey,
          claims: Array.isArray(response?.claims) ? response.claims : [],
          error: '',
        })
      })
      .catch((requestError) => {
        if (!active || requestError?.code === 'REQUEST_ABORTED') {
          return
        }
        setResource({
          key: requestKey,
          claims: [],
          error: requestError?.message || 'Claim review could not be loaded.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [page, reloadVersion, requestKey, status])

  useEffect(() => {
    document.title = 'Claim Review | Admin | Smart Campus Lost & Found'
  }, [])

  const refresh = () => setReloadVersion((version) => version + 1)

  const runReview = async (claim) => {
    if (actionLock.current) {
      return
    }
    const decision = decisions[claim.id] || 'under_review'
    const reviewNote = (notes[claim.id] || '').trim()
    if (
      (decision === 'needs_information' || decision === 'rejected') &&
      !reviewNote
    ) {
      setErrorMessage(
        decision === 'rejected'
          ? 'Add a reason before rejecting a claim.'
          : 'Add a note describing the information needed.',
      )
      setFeedback('')
      return
    }

    actionLock.current = true
    setPendingClaimId(claim.id)
    setErrorMessage('')
    setFeedback('')
    try {
      await reviewAdminClaim(claim.id, { decision, reviewNote })
      setFeedback(`Claim updated: ${formatStatus(decision)}.`)
      refresh()
    } catch (requestError) {
      setErrorMessage(
        requestError?.message || 'The claim decision could not be saved.',
      )
    } finally {
      actionLock.current = false
      setPendingClaimId('')
    }
  }

  const runRecovery = async (claim) => {
    if (actionLock.current) {
      return
    }
    actionLock.current = true
    setPendingClaimId(claim.id)
    setErrorMessage('')
    setFeedback('')
    try {
      await completeItemRecovery(claim.id)
      setFeedback('Recovery completion was recorded.')
      refresh()
    } catch (requestError) {
      setErrorMessage(
        requestError?.message || 'Recovery completion could not be recorded.',
      )
    } finally {
      actionLock.current = false
      setPendingClaimId('')
    }
  }

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title="Claim Review"
          description="Review claimant-provided information and record a documented decision."
          badge="CLAIMS MANAGEMENT"
        />

        <div className="admin-workflow-toolbar">
          <label>
            Claim status
            <select
              value={status}
              onChange={(event) => {
                setPage(1)
                setStatus(event.target.value)
              }}
            >
              {statusOptions.map((option) => (
                <option value={option.value} key={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <span className="admin-filter-note" aria-live="polite">
            {isLoading ? 'Loading claims...' : `${pagination.total} total claims`}
          </span>
        </div>

        {feedback && <p className="claim-feedback-success" role="status">{feedback}</p>}
        {errorMessage && <p className="claim-feedback-error" role="alert">{errorMessage}</p>}

        {isLoading ? (
          <p className="admin-workflow-state" role="status">Loading claim submissions...</p>
        ) : loadError ? (
          <section className="admin-workflow-state" role="alert">
            <p>{loadError}</p>
            <button className="admin-workflow-button" type="button" onClick={refresh}>
              Try again
            </button>
          </section>
        ) : visibleClaims.length === 0 ? (
          <p className="admin-workflow-state" role="status">No claims match this status.</p>
        ) : (
          <section className="admin-workflow-list" aria-label="Submitted claims">
            {visibleClaims.map((claim) => {
              const claimStatus = claim.status || 'pending'
              const item = claim.item
              const pending = pendingClaimId === claim.id
              const canReview = [
                'pending',
                'under_review',
                'needs_information',
              ].includes(claimStatus)
              const canCompleteRecovery =
                claimStatus === 'approved' && item?.status === 'claimed'
              return (
                <article className="admin-workflow-card admin-claim-card" key={claim.id}>
                  <div className="admin-claim-card-main">
                    <div className="admin-claim-card-media">
                      {item?.photoUrl && (
                        <img
                          src={item.photoUrl}
                          alt={`${item.title || 'Item'} report`}
                          onError={(event) => {
                            event.currentTarget.hidden = true
                            event.currentTarget.nextElementSibling?.removeAttribute('hidden')
                          }}
                        />
                      )}
                      <div className="admin-claim-photo-placeholder" hidden={Boolean(item?.photoUrl)}>
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <rect x="3" y="4" width="18" height="16" rx="2" />
                          <circle cx="8.5" cy="9" r="1.5" />
                          <path d="m21 15-5-5L5 20" />
                        </svg>
                        <span>No item photo</span>
                      </div>
                    </div>

                    <div className="admin-claim-card-content">
                      <header className="admin-claim-card-header">
                        <div className="admin-claim-card-flags">
                          {item && (
                            <span className={`admin-report-type-flag is-${statusClass(item.reportType)}`}>
                              {formatStatus(item.reportType)}
                            </span>
                          )}
                          {item?.category?.name && (
                            <span className="admin-report-category-flag">
                              {item.category.name}
                            </span>
                          )}
                          {item?.status && (
                            <span className={`admin-claim-item-flag is-${statusClass(item.status)}`}>
                              Item {formatStatus(item.status)}
                            </span>
                          )}
                        </div>
                        <span className={`admin-workflow-badge is-${statusClass(claimStatus)}`}>
                          {formatStatus(claimStatus)}
                        </span>
                      </header>

                      <h2 className="admin-claim-card-title">
                        {item?.title || 'Report unavailable'}
                      </h2>
                      <div className="admin-claim-card-meta">
                        <span>
                          <small>Claimant</small>
                          <strong>{claim.claimantName || 'Campus user'}</strong>
                        </span>
                        <span>
                          <small>Location</small>
                          <strong>{item?.location || 'Location unavailable'}</strong>
                        </span>
                        <span>
                          <small>Submitted</small>
                          <strong>
                            {claim.createdAt
                              ? new Date(claim.createdAt).toLocaleString()
                              : 'Date unavailable'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="admin-claim-card-details">
                      <section className="admin-claim-evidence" aria-label="Claimant's message">
                        <h3>Claimant&apos;s message</h3>
                        <p>{claim.details}</p>
                      </section>
                      {item?.description && (
                        <section className="admin-claim-evidence admin-claim-report-description">
                          <h3>Report description</h3>
                          <p>{item.description}</p>
                        </section>
                      )}
                      {!item && (
                        <p className="admin-claim-unavailable">
                          This report is no longer available to review.
                        </p>
                      )}
                      {claim.reviewNote && (
                        <p className="admin-claim-previous-note">
                          <strong>Previous review note:</strong> {claim.reviewNote}
                        </p>
                      )}

                      {canReview && (
                        <form
                          className="admin-workflow-form admin-claim-review-form"
                          onSubmit={(event) => {
                            event.preventDefault()
                            void runReview(claim)
                          }}
                        >
                          <label>
                            Decision
                            <select
                              value={decisions[claim.id] || 'under_review'}
                              onChange={(event) =>
                                setDecisions((current) => ({
                                  ...current,
                                  [claim.id]: event.target.value,
                                }))
                              }
                            >
                              {decisionOptions.map((option) => (
                                <option value={option.value} key={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Review note
                            <textarea
                              maxLength={1000}
                              value={notes[claim.id] ?? ''}
                              onChange={(event) =>
                                setNotes((current) => ({
                                  ...current,
                                  [claim.id]: event.target.value,
                                }))
                              }
                              placeholder="A clear reason is required for requests or rejection."
                            />
                          </label>
                          <div className="admin-workflow-form-actions">
                            <button className="is-primary" type="submit" disabled={pending}>
                              {pending ? 'Saving...' : 'Save decision'}
                            </button>
                          </div>
                        </form>
                      )}
                      {canCompleteRecovery && (
                        <div className="admin-workflow-form-actions admin-claim-recovery-actions">
                          <button
                            className="admin-workflow-button is-primary"
                            type="button"
                            disabled={pending}
                            onClick={() => void runRecovery(claim)}
                          >
                            {pending ? 'Recording...' : 'Record completed handover'}
                          </button>
                        </div>
                      )}
                      {claimStatus === 'approved' && item?.status === 'resolved' && (
                        <p className="claim-feedback-success admin-claim-complete" role="status">
                          Item recovery is complete.
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </section>
        )}

        {!loadError && pageCount > 1 && (
          <nav className="admin-workflow-pagination" aria-label="Claim queue pagination">
            <button
              type="button"
              disabled={isLoading || page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>
            <span>Page {page} of {pageCount}</span>
            <button
              type="button"
              disabled={isLoading || page >= pageCount}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  )
}

export default AdminClaimsPage
