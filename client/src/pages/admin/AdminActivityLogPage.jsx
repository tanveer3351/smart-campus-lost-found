import { useEffect, useState } from 'react'
import { AdminPageHeading } from '../../components/admin/AdminPageElements.jsx'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import { listAdminActivity } from '../../services/api/adminService.js'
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

function formatAction(value) {
  return String(value || 'unknown')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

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
    <main className="admin-dashboard-main">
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
            {records.map((record) => (
              <article className="admin-workflow-card" key={record.id}>
                <header className="admin-workflow-card-header">
                  <div>
                    <h2>{formatAction(record.action)}</h2>
                    <p>
                      {record.actorName} · {formatDate(record.createdAt)}
                    </p>
                  </div>
                  <span className="admin-workflow-badge">
                    {formatAction(record.targetType)}
                  </span>
                </header>
                <p>
                  Target: <code>{record.targetId}</code>
                  {record.reason ? ` · ${record.reason}` : ''}
                </p>
                {record.details && (
                  <details className="admin-activity-details">
                    <summary>Decision details</summary>
                    <pre>{JSON.stringify(record.details, null, 2)}</pre>
                  </details>
                )}
              </article>
            ))}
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
