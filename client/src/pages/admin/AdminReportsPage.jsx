import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { AdminPageHeading } from '../../components/admin/AdminPageElements.jsx'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import {
  getAdminReport,
  listAdminReports,
  moderateAdminReport,
} from '../../services/api/adminService.js'
import {
  createItemViewVisitId,
  recordItemView,
} from '../../services/api/itemsService.js'
import '../../styles/claims-admin.css'

const pageSize = 12
const moderationStatuses = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending review' },
  { value: 'flagged', label: 'Flagged' },
  { value: 'in_review', label: 'In review' },
  { value: 'approved', label: 'Approved' },
  { value: 'hidden', label: 'Hidden' },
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
    : date.toLocaleString()
}

function AdminReportsPage({ initialStatus = '' }) {
  useDashboardPageMetadata('Reports | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const [viewVisitId] = useState(createItemViewVisitId)
  const [status, setStatus] = useState(initialStatus || searchParams.get('status') || 'pending')
  const [type, setType] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 })
  const [resource, setResource] = useState(null)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [selectedId, setSelectedId] = useState('')
  const [detailVisitId, setDetailVisitId] = useState(0)
  const [detailResource, setDetailResource] = useState(null)
  const [viewTrackingErrorKey, setViewTrackingErrorKey] = useState('')
  const [reason, setReason] = useState('')
  const [pendingAction, setPendingAction] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [actionError, setActionError] = useState('')
  const actionLock = useRef(false)
  const requestKey = JSON.stringify([status, type, keyword, page, reloadVersion])
  const isLoading = resource?.key !== requestKey
  const result = resource?.key === requestKey ? resource : null
  const loadError = result?.error || ''
  const reports = result?.reports || []
  const detailKey = `${selectedId}:${reloadVersion}:${detailVisitId}`
  const viewTrackingKey =
    `${viewVisitId}:admin:${selectedId}:${location.key}:${detailVisitId}`
  const detailLoading =
    Boolean(selectedId) && detailResource?.key !== detailKey
  const detail =
    detailResource?.key === detailKey ? detailResource.item : null
  const detailError =
    detailResource?.key === detailKey ? detailResource.error : ''
  const pageCount = Math.max(1, pagination.totalPages || 0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    listAdminReports(
      {
        page,
        limit: pageSize,
        ...(status ? { status } : {}),
        ...(type ? { type } : {}),
        ...(keyword ? { keyword } : {}),
      },
      { signal: controller.signal },
    )
      .then((response) => {
        if (!active) {
          return
        }
        const nextReports = Array.isArray(response?.reports) ? response.reports : []
        const nextPagination = response?.pagination || {
          total: 0,
          totalPages: 0,
        }
        setPagination(nextPagination)
        setResource({ key: requestKey, reports: nextReports, error: '' })
      })
      .catch((error) => {
        if (!active || error?.code === 'REQUEST_ABORTED') {
          return
        }
        setResource({
          key: requestKey,
          reports: [],
          error: error?.message || 'The report queue could not be loaded.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [keyword, page, reloadVersion, requestKey, status, type])

  useEffect(() => {
    document.title = 'Reports | Admin | Smart Campus Lost & Found'
  }, [])

  useEffect(() => {
    if (!selectedId) {
      return undefined
    }
    const controller = new AbortController()
    let active = true
    getAdminReport(selectedId, { signal: controller.signal })
      .then((response) => {
        if (active) {
          const item = response?.item || null
          setDetailResource({
            key: detailKey,
            item,
            error: '',
          })
          if (item) {
            recordItemView(
              item.id,
              `${viewVisitId}:admin:${location.key}:${detailVisitId}`,
              { authenticated: true },
            )
              .then((viewResult) => {
                const views = viewResult?.item?.views
                if (!active || !Number.isSafeInteger(views)) {
                  return
                }
                setViewTrackingErrorKey((current) =>
                  current === viewTrackingKey ? '' : current,
                )
                setDetailResource((current) =>
                  current?.key === detailKey && current.item
                    ? { ...current, item: { ...current.item, views } }
                    : current,
                )
              })
              .catch(() => {
                if (active) {
                  setViewTrackingErrorKey(viewTrackingKey)
                }
              })
          }
        }
      })
      .catch((error) => {
        if (!active || error?.code === 'REQUEST_ABORTED') {
          return
        }
        setDetailResource({
          key: detailKey,
          item: null,
          error: error?.message || 'Report details could not be loaded.',
        })
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [
    detailKey,
    detailVisitId,
    location.key,
    selectedId,
    viewTrackingKey,
    viewVisitId,
  ])

  const refresh = () => setReloadVersion((version) => version + 1)

  const applySearch = (event) => {
    event.preventDefault()
    setPage(1)
    setKeyword(searchInput.trim().replace(/\s+/g, ' '))
  }

  const moderate = async (decision) => {
    if (!detail || actionLock.current) {
      return
    }
    if (decision === 'reject' && !reason.trim()) {
      setActionError('Add a reason before rejecting this report.')
      setFeedback('')
      return
    }
    actionLock.current = true
    setPendingAction(true)
    setFeedback('')
    setActionError('')
    try {
      await moderateAdminReport(detail.id, {
        decision,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      })
      setFeedback(
        decision === 'approve'
          ? 'The report was approved and is now eligible for public display.'
          : 'The report was rejected and hidden from public listings.',
      )
      setReason('')
      refresh()
    } catch (error) {
      setActionError(error?.message || 'The moderation decision could not be saved.')
    } finally {
      actionLock.current = false
      setPendingAction(false)
    }
  }

  const canModerate = ['pending', 'flagged', 'in_review'].includes(
    detail?.moderationStatus,
  )

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title={initialStatus === 'flagged' ? 'Flagged Review' : 'Reports'}
          description="Review submissions and record approval or rejection decisions."
          badge="REPORT MODERATION"
        />
        <form className="admin-workflow-toolbar" onSubmit={applySearch}>
          <label>
            Search reports
            <input
              type="search"
              maxLength={100}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Title, category, or location"
            />
          </label>
          <label>
            Moderation status
            <select
              value={status}
              onChange={(event) => {
                setPage(1)
                setStatus(event.target.value)
              }}
            >
              {moderationStatuses.map((option) => (
                <option value={option.value} key={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label>
            Report type
            <select
              value={type}
              onChange={(event) => {
                setPage(1)
                setType(event.target.value)
              }}
            >
              <option value="">All types</option>
              <option value="lost">Lost</option>
              <option value="found">Found</option>
            </select>
          </label>
          <button className="admin-workflow-button is-primary" type="submit">
            Search
          </button>
        </form>

        <p className="admin-filter-note" role="status" aria-live="polite">
          {isLoading ? 'Loading reports...' : `${pagination.total} reports`}
        </p>
        {feedback && <p className="claim-feedback-success" role="status">{feedback}</p>}
        {actionError && <p className="claim-feedback-error" role="alert">{actionError}</p>}

        {isLoading ? (
          <p className="admin-workflow-state" role="status">Loading report queue...</p>
        ) : loadError ? (
          <section className="admin-workflow-state" role="alert">
            <p>{loadError}</p>
            <button className="admin-workflow-button" type="button" onClick={refresh}>
              Try again
            </button>
          </section>
        ) : reports.length === 0 ? (
          <p className="admin-workflow-state" role="status">No reports match these filters.</p>
        ) : (
          <section className="admin-workflow-list" aria-label="Report moderation queue">
            {reports.map((report) => (
              <article className="admin-workflow-card admin-report-card" key={report.id}>
                <div className="admin-report-card-main">
                  <div className="admin-report-card-media">
                    {report.photoUrl && (
                      <img
                        src={report.photoUrl}
                        alt={`${report.title} report`}
                        onError={(event) => {
                          event.currentTarget.hidden = true
                          event.currentTarget.nextElementSibling?.removeAttribute('hidden')
                        }}
                      />
                    )}
                    <div className="admin-report-card-photo-placeholder" hidden={Boolean(report.photoUrl)}>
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
                      <span>No photo submitted</span>
                    </div>
                  </div>
                  <div className="admin-report-card-content">
                    <header className="admin-report-card-header">
                      <div className="admin-report-card-heading">
                        <div className="admin-report-card-flags">
                          <span className={`admin-report-type-flag is-${statusClass(report.reportType)}`}>
                            {formatStatus(report.reportType)}
                          </span>
                          <span className="admin-report-category-flag">
                            {report.category || 'Uncategorized'}
                          </span>
                        </div>
                        <h2>{report.title}</h2>
                      </div>
                      <span className={`admin-workflow-badge is-${statusClass(report.moderationStatus)}`}>
                        {formatStatus(report.moderationStatus)}
                      </span>
                    </header>
                    <div className="admin-report-card-meta">
                      <span className="admin-report-location">
                        <svg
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
                        {report.location || 'Location unavailable'}
                      </span>
                      <span>Submitted {formatDate(report.submittedAt)}</span>
                    </div>
                    <button
                      className="admin-workflow-button admin-report-review-button"
                      type="button"
                      aria-expanded={selectedId === report.id}
                      onClick={() => {
                        if (selectedId !== report.id) {
                          setDetailVisitId((current) => current + 1)
                        }
                        setSelectedId((current) => current === report.id ? '' : report.id)
                        setDetailResource(null)
                        setViewTrackingErrorKey('')
                        setActionError('')
                        setFeedback('')
                        setReason('')
                      }}
                    >
                      {selectedId === report.id ? 'Close details' : 'Review report'}
                    </button>
                  </div>
                </div>
                {selectedId === report.id && (
                  <div className="admin-workflow-detail-panel">
                    {detailLoading ? (
                      <p role="status">Loading report details...</p>
                    ) : detailError ? (
                      <div role="alert">
                        <p>{detailError}</p>
                        <button
                          className="admin-workflow-button"
                          type="button"
                          onClick={() => {
                            setDetailResource(null)
                            refresh()
                          }}
                        >
                          Try again
                        </button>
                      </div>
                    ) : detail ? (
                      <>
                        <p><strong>Views:</strong> {detail.views ?? 0}</p>
                        {viewTrackingErrorKey === viewTrackingKey && (
                          <p role="status">The view count could not be updated.</p>
                        )}
                        <p className="admin-workflow-detail">{detail.description}</p>
                        <p>
                          <strong>Keywords:</strong>{' '}
                          {detail.keywords?.length ? detail.keywords.join(', ') : 'None'}
                        </p>
                        <p>
                          <strong>Occurrence:</strong>{' '}
                          {detail.occurrenceDate || 'Date unavailable'}
                          {detail.timeRange ? ` · ${detail.timeRange}` : ''}
                        </p>
                        {detail.color && <p><strong>Color:</strong> {detail.color}</p>}
                        {detail.brand && <p><strong>Brand:</strong> {detail.brand}</p>}
                        {detail.condition && (
                          <p><strong>Condition:</strong> {formatStatus(detail.condition)}</p>
                        )}
                        {detail.photoUrl ? (
                          <img
                            className="admin-workflow-report-photo"
                            src={detail.photoUrl}
                            alt={`${detail.title} report`}
                            onError={(event) => {
                              event.currentTarget.hidden = true
                            }}
                          />
                        ) : (
                          <p>No report photo is available.</p>
                        )}
                        {canModerate ? (
                          <form
                            className="admin-workflow-form"
                            onSubmit={(event) => event.preventDefault()}
                          >
                            <label>
                              Reason (required for rejection)
                              <textarea
                                maxLength={1000}
                                value={reason}
                                onChange={(event) => setReason(event.target.value)}
                              />
                            </label>
                            <div className="admin-workflow-form-actions">
                              <button
                                className="is-primary"
                                type="button"
                                disabled={pendingAction}
                                onClick={() => void moderate('approve')}
                              >
                                {pendingAction ? 'Saving...' : 'Approve report'}
                              </button>
                              <button
                                type="button"
                                disabled={pendingAction}
                                onClick={() => void moderate('reject')}
                              >
                                Reject and hide
                              </button>
                            </div>
                          </form>
                        ) : (
                          <p className="admin-workflow-state">
                            This report is not awaiting a moderation decision.
                          </p>
                        )}
                      </>
                    ) : null}
                  </div>
                )}
              </article>
            ))}
          </section>
        )}

        {!loadError && pageCount > 1 && (
          <nav className="admin-workflow-pagination" aria-label="Report queue pagination">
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
        <p className="admin-back-link">
          <Link className="admin-inline-link" to="/admin-activity-log">
            View activity log <span aria-hidden="true">→</span>
          </Link>
        </p>
      </div>
    </main>
  )
}

export default AdminReportsPage
