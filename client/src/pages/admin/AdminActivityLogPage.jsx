import { useEffect, useState } from 'react'
import { AdminPageHeading } from '../../components/admin/AdminPageElements.jsx'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import { listAdminActivity } from '../../services/api/adminService.js'
import {
  formatActivityAction,
  formatActivityStatus,
  getActivityCategorySummary,
  getActivityDetailRows,
  getActivityStatusTone,
} from '../../utils/adminActivityPresentation.js'
import '../../styles/claims-admin.css'

const pageSize = 25
const actionOptions = [
  { value: '', label: 'All actions' },
  { value: 'claim_status_changed', label: 'Claim decision' },
  { value: 'report_approved', label: 'Report approved' },
  { value: 'report_rejected', label: 'Report rejected' },
  { value: 'recovery_completed', label: 'Recovery completed' },
  { value: 'category_created', label: 'Category created' },
  { value: 'category_updated', label: 'Category updated' },
  { value: 'category_deactivated', label: 'Category deactivated' },
  { value: 'flagged_for_review', label: 'Flagged for review' },
  { value: 'hidden_from_public', label: 'Hidden from public' },
  { value: 'restored_to_public', label: 'Restored to public' },
]

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleString()
}

function AdminActivityLogPage() {
  useDashboardPageMetadata('Activity Log | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 })
  const [reloadVersion, setReloadVersion] = useState(0)
  const [resource, setResource] = useState(null)
  const requestKey = JSON.stringify([action, page, reloadVersion])
  const isLoading = resource?.key !== requestKey
  const result = resource?.key === requestKey ? resource : null
  const error = result?.error || ''
  const records = result?.activities || []
  const pageCount = Math.max(1, pagination.totalPages || 0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    listAdminActivity(
      { page, limit: pageSize, ...(action ? { action } : {}) },
      { signal: controller.signal },
    )
      .then((response) => {
        if (!active) {
          return
        }
        const nextActivities = Array.isArray(response?.activities)
          ? response.activities
          : []
        const nextPagination = response?.pagination || {
          total: 0,
          totalPages: 0,
        }
        setPagination(nextPagination)
        setResource({ key: requestKey, activities: nextActivities, error: '' })
      })
      .catch((requestError) => {
        if (!active || requestError?.code === 'REQUEST_ABORTED') {
          return
        }
        setResource({
          key: requestKey,
          activities: [],
          error: requestError?.message || 'The activity log could not be loaded.',
        })
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [action, page, reloadVersion, requestKey])

  useEffect(() => {
    document.title = 'Activity Log | Admin | Smart Campus Lost & Found'
  }, [])

  const refresh = () => setReloadVersion((version) => version + 1)

  return (
    <main className="admin-dashboard-main admin-activity-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title="Activity Log"
          description="Review administrator decisions and recovery lifecycle events."
          badge="AUDIT TRAIL"
        />
        <div className="admin-workflow-toolbar">
          <label>
            Filter by action
            <select
              value={action}
              onChange={(event) => {
                setPage(1)
                setAction(event.target.value)
              }}
            >
              {actionOptions.map((option) => (
                <option value={option.value} key={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <span className="admin-filter-note" aria-live="polite">
            {isLoading ? 'Loading activity...' : `${pagination.total} events`}
          </span>
        </div>

        {isLoading ? (
          <p className="admin-workflow-state" role="status">Loading administration activity...</p>
        ) : error ? (
          <section className="admin-workflow-state" role="alert">
            <p>{error}</p>
            <button className="admin-workflow-button" type="button" onClick={refresh}>
              Try again
            </button>
          </section>
        ) : records.length === 0 ? (
          <p className="admin-workflow-state" role="status">
            No administration activity matches this filter.
          </p>
        ) : (
          <section className="admin-workflow-list" aria-label="Administration activity">
            {records.map((record) => {
              const item = record.item
              const detailRows = getActivityDetailRows(record.details)
              const actionLabel = formatActivityAction(record.action, record.details)
              const categorySummary = record.targetType === 'category'
                ? getActivityCategorySummary(record.details, record.action)
                : null
              const reportTypeTone =
                item?.reportType === 'lost'
                  ? 'lost'
                  : item?.reportType === 'found'
                    ? 'found'
                    : 'neutral'
              const actionTone = getActivityStatusTone(
                record.details?.to_moderation_status
                  || record.details?.to_status
                  || record.details?.decision,
              )
              const isAutomatic =
                record.details?.automatic === true
                || record.details?.automatically_rejected === true

              return (
                <article className="admin-workflow-card admin-activity-card" key={record.id}>
                  <header className="admin-activity-card-header">
                    <div className="admin-activity-heading">
                      <div className="admin-activity-flags">
                        <span className={`admin-activity-action-flag is-${actionTone}`}>
                          {actionLabel}
                        </span>
                        {isAutomatic && (
                          <span className="admin-activity-auto-flag">Automatic</span>
                        )}
                      </div>
                      <h2>{item?.title || actionLabel}</h2>
                      <p>
                        {record.actorName} <span aria-hidden="true">·</span>{' '}
                        {formatDate(record.createdAt)}
                      </p>
                    </div>
                  </header>

                  {item ? (
                    <section className="admin-activity-item" aria-label="Related item report">
                      <div className="admin-activity-item-photo">
                        <span className="admin-activity-photo-placeholder" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
                            <circle cx="9" cy="10" r="1.5" />
                            <path d="m20.5 15-5-5L6 19.5" />
                          </svg>
                        </span>
                        {item.photoUrl && (
                          <img
                            src={item.photoUrl}
                            alt=""
                            loading="lazy"
                            onError={(event) => {
                              event.currentTarget.hidden = true
                            }}
                          />
                        )}
                      </div>
                      <div className="admin-activity-item-info">
                        <div className="admin-activity-item-flags">
                          <span className={`admin-activity-type-flag is-${reportTypeTone}`}>
                            {item.reportType === 'lost'
                              ? 'Lost item'
                              : item.reportType === 'found'
                                ? 'Found item'
                                : 'Item report'}
                          </span>
                          <span
                            className={`admin-activity-status-flag is-${getActivityStatusTone(
                              item.moderationStatus || item.status,
                            )}`}
                          >
                            {formatActivityStatus(item.moderationStatus || item.status)}
                          </span>
                        </div>
                        <p>
                          {item.category || 'Uncategorized'}
                          <span aria-hidden="true"> · </span>
                          {item.location || 'Location unavailable'}
                        </p>
                      </div>
                    </section>
                  ) : categorySummary ? (
                    <section className="admin-activity-category" aria-label="Related category">
                      <span className="admin-activity-category-label">Category</span>
                      <strong>{categorySummary.name}</strong>
                      {categorySummary.isActive !== null && (
                        <span className={`admin-activity-category-status is-${categorySummary.isActive ? 'active' : 'inactive'}`}>
                          {categorySummary.isActive ? 'Active' : 'Inactive'}
                        </span>
                      )}
                    </section>
                  ) : (
                    <p className="admin-activity-target-fallback">
                      Related record: {formatActivityStatus(record.targetType)}
                    </p>
                  )}

                  {detailRows.length > 0 && (
                    <section className="admin-activity-changes" aria-label="Activity summary">
                      {detailRows.map((row) => (
                        <div className="admin-activity-change" key={row.label}>
                          <span>{row.label}</span>
                          {row.from || row.to ? (
                            <div className="admin-activity-status-flow">
                              {row.from && (
                                <span className={`admin-activity-status-flag is-${getActivityStatusTone(row.from)}`}>
                                  {formatActivityStatus(row.from)}
                                </span>
                              )}
                              {row.from && row.to && <span aria-hidden="true">→</span>}
                              {row.to && (
                                <span className={`admin-activity-status-flag is-${getActivityStatusTone(row.to)}`}>
                                  {formatActivityStatus(row.to)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <strong className={`is-${row.tone || 'neutral'}`}>{row.value}</strong>
                          )}
                        </div>
                      ))}
                    </section>
                  )}

                  {record.reason && (
                    <p className="admin-activity-reason">
                      <strong>Administrator note</strong>
                      <span>{record.reason}</span>
                    </p>
                  )}
                </article>
              )
            })}
          </section>
        )}

        {!error && pageCount > 1 && (
          <nav className="admin-workflow-pagination" aria-label="Activity pagination">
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

export default AdminActivityLogPage
