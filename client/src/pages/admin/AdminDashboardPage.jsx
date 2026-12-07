import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminPageHeading } from '../../components/admin/AdminPageElements.jsx'
import useCategories from '../../hooks/useCategories.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import {
  listAdminActivity,
  listAdminReports,
} from '../../services/api/adminService.js'
import {
  formatActivityAction,
  getActivityCategorySummary,
} from '../../utils/adminActivityPresentation.js'

const reportLimit = 5
const activityLimit = 4

const statIcons = {
  reports: (
    <>
      <path d="M6 3h8l5 5v13H6z" />
      <path d="M14 3v6h5M9 13h7M9 17h7" />
    </>
  ),
  flagged: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4c5-3 9 3 14 0v11c-5 3-9-3-14 0" />
    </>
  ),
  hidden: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" />
    </>
  ),
  categories: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="8" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" />
    </>
  ),
}

function getReportSnapshot(result, label) {
  if (result.status === 'rejected') {
    return {
      count: null,
      reports: [],
      error: result.reason?.message || `${label} could not be loaded.`,
    }
  }

  const response = result.value
  if (
    !Number.isSafeInteger(response?.pagination?.total)
    || !Array.isArray(response?.reports)
  ) {
    return {
      count: null,
      reports: [],
      error: `${label} data was incomplete.`,
    }
  }

  return {
    count: response.pagination.total,
    reports: response.reports,
    error: '',
  }
}

function getActivitySnapshot(result) {
  if (result.status === 'rejected') {
    return {
      records: [],
      error: result.reason?.message || 'Recent activity could not be loaded.',
    }
  }

  if (!Array.isArray(result.value?.activities)) {
    return {
      records: [],
      error: 'Recent activity data was incomplete.',
    }
  }

  return { records: result.value.activities, error: '' }
}

function formatDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString()
}

function OverviewStatCard({ label, description, icon, kind, metric, to }) {
  const value = metric?.count ?? (metric?.error ? '—' : '…')
  const accessibleValue = metric?.count ?? (metric?.error ? 'unavailable' : 'loading')

  return (
    <Link
      className="admin-stat-card"
      to={to}
      aria-label={`${label}: ${accessibleValue}`}
      title={metric?.error || undefined}
    >
      <span className={`admin-stat-icon admin-stat-icon-${kind}`} aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {statIcons[icon]}
        </svg>
      </span>
      <span className="admin-stat-label">{label}</span>
      <strong className="admin-stat-value">{value}</strong>
      <small>{metric?.error ? 'Could not load this count' : description}</small>
    </Link>
  )
}

function AdminDashboardPage() {
  useDashboardPageMetadata('Admin Dashboard | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const [overviewResource, setOverviewResource] = useState(null)
  const [reloadVersion, setReloadVersion] = useState(0)
  const {
    categories,
    error: categoriesError,
    isLoading: categoriesLoading,
    refetch: refetchCategories,
  } = useCategories({ admin: true })
  const overview =
    overviewResource?.version === reloadVersion ? overviewResource.data : null

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    Promise.allSettled([
      listAdminReports(
        { page: 1, limit: reportLimit, status: 'pending' },
        { signal: controller.signal },
      ),
      listAdminReports(
        { page: 1, limit: 1, status: 'flagged' },
        { signal: controller.signal },
      ),
      listAdminReports(
        { page: 1, limit: 1, status: 'hidden' },
        { signal: controller.signal },
      ),
      listAdminActivity(
        { page: 1, limit: activityLimit },
        { signal: controller.signal },
      ),
    ]).then(([pending, flagged, hidden, activity]) => {
      if (!active) {
        return
      }
      setOverviewResource({
        version: reloadVersion,
        data: {
          pending: getReportSnapshot(pending, 'Pending reports'),
          flagged: getReportSnapshot(flagged, 'Flagged reports'),
          hidden: getReportSnapshot(hidden, 'Hidden reports'),
          activity: getActivitySnapshot(activity),
        },
      })
    })

    return () => {
      active = false
      controller.abort()
    }
  }, [reloadVersion])

  const activeCategoryCount = categories.filter((category) => category.isActive).length
  const inactiveCategoryCount = categories.length - activeCategoryCount
  const categoriesErrorMessage =
    categoriesError?.message || 'Categories could not be loaded.'
  const categoryMetric = categoriesLoading
    ? null
    : categoriesError
      ? { count: null, error: categoriesErrorMessage }
      : { count: activeCategoryCount, error: '' }
  const loadErrors = [
    overview?.pending.error,
    overview?.flagged.error,
    overview?.hidden.error,
    overview?.activity.error,
    !categoriesLoading && categoriesError ? categoriesErrorMessage : '',
  ].filter(Boolean)

  const refreshOverview = () => {
    refetchCategories()
    setReloadVersion((version) => version + 1)
  }

  return (
    <main className="admin-dashboard-main admin-overview-main">
      <div className="admin-dashboard-content" id="overview">
        <AdminPageHeading
          title="Admin Dashboard"
          description="Monitor reports, review flagged listings, and manage campus categories."
          badge="ADMIN OVERVIEW"
        />

        {loadErrors.length > 0 && (
          <div className="admin-overview-alert" role="alert">
            <p>
              Some dashboard data could not be loaded. {loadErrors.join(' ')}
            </p>
            <button type="button" onClick={refreshOverview}>Retry</button>
          </div>
        )}

        <section className="admin-overview-summary" aria-labelledby="admin-summary-title">
          <div className="admin-overview-section-heading">
            <div>
              <p className="admin-section-kicker">CAMPUS OPERATIONS</p>
              <h2 id="admin-summary-title">Overview at a glance</h2>
            </div>
            <span className="admin-summary-status">LIVE OVERVIEW</span>
          </div>
          <div className="admin-stat-grid">
            <OverviewStatCard
              label="REPORTS TO REVIEW"
              description="Pending admin review"
              icon="reports"
              kind="blue"
              metric={overview?.pending}
              to="/admin-reports?status=pending"
            />
            <OverviewStatCard
              label="FLAGGED FOR REVIEW"
              description="Needs a closer look"
              icon="flagged"
              kind="gold"
              metric={overview?.flagged}
              to="/admin-flagged-reports"
            />
            <OverviewStatCard
              label="HIDDEN FROM PUBLIC"
              description="Retained and restorable"
              icon="hidden"
              kind="red"
              metric={overview?.hidden}
              to="/admin-reports?status=hidden"
            />
            <Link
              className="admin-stat-card"
              to="/admin-categories"
              aria-label={`Active categories: ${categoryMetric?.count ?? (categoryMetric?.error ? 'unavailable' : 'loading')}`}
              title={categoryMetric?.error || undefined}
            >
              <span className="admin-stat-icon admin-stat-icon-teal" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {statIcons.categories}
                </svg>
              </span>
              <span className="admin-stat-label">ACTIVE CATEGORIES</span>
              <strong className="admin-stat-value">
                {categoryMetric?.count ?? (categoryMetric?.error ? '—' : '…')}
              </strong>
              <small>
                {categoryMetric?.error
                  ? 'Could not load categories'
                  : categoriesLoading
                    ? 'Loading categories'
                    : `${inactiveCategoryCount} inactive`}
              </small>
            </Link>
          </div>
        </section>

        <div className="admin-overview-grid">
          <div className="admin-overview-primary">
            <section
              className="dashboard-panel admin-content-panel admin-review-panel"
              id="reports"
              aria-labelledby="admin-reports-title"
            >
              <div className="admin-panel-heading">
                <div>
                  <p className="admin-section-kicker">INCOMING</p>
                  <h2 id="admin-reports-title">Reports awaiting review</h2>
                </div>
                <span className="admin-panel-count">
                  {overview?.pending.count ?? (overview?.pending.error ? 'Unavailable' : 'Loading')}
                </span>
              </div>
              {!overview ? (
                <p className="admin-overview-state" role="status">Loading pending reports…</p>
              ) : overview.pending.error ? (
                <p className="admin-overview-state" role="alert">
                  {overview.pending.error}
                </p>
              ) : overview.pending.reports.length === 0 ? (
                <div className="admin-empty-state" role="status">
                  <strong>You’re all caught up</strong>
                  <p>No reports are waiting for review.</p>
                </div>
              ) : (
                <ul className="admin-overview-report-list">
                  {overview.pending.reports.map((report) => (
                    <li key={report.id}>
                      <Link
                        className="admin-overview-report-link"
                        to="/admin-reports?status=pending"
                      >
                        <span className={`admin-overview-report-type is-${report.reportType}`}>
                          {report.reportType === 'lost' ? 'Lost' : 'Found'}
                        </span>
                        <span className="admin-overview-report-info">
                          <strong>{report.title}</strong>
                          <small>
                            {report.category || 'Uncategorized'}
                            <span aria-hidden="true"> · </span>
                            {report.location || 'Location unavailable'}
                          </small>
                        </span>
                        <time dateTime={report.submittedAt}>
                          {formatDate(report.submittedAt)}
                        </time>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="admin-inline-link" to="/admin-reports?status=pending">
                Open report management <span aria-hidden="true">→</span>
              </Link>
            </section>

            <section
              className="dashboard-panel admin-content-panel admin-activity-panel"
              id="activity"
              aria-labelledby="admin-activity-title"
            >
              <div className="admin-panel-heading">
                <div>
                  <p className="admin-section-kicker">AUDIT TRAIL</p>
                  <h2 id="admin-activity-title">Recent moderation activity</h2>
                </div>
              </div>
              {!overview ? (
                <p className="admin-overview-state" role="status">Loading activity…</p>
              ) : overview.activity.error ? (
                <p className="admin-overview-state" role="alert">{overview.activity.error}</p>
              ) : overview.activity.records.length === 0 ? (
                <div className="admin-activity-empty">
                  <span className="admin-activity-dot" aria-hidden="true" />
                  <p>No moderation activity has been recorded yet.</p>
                </div>
              ) : (
                <ul className="admin-overview-activity-list">
                  {overview.activity.records.map((record) => {
                    const category = record.targetType === 'category'
                      ? getActivityCategorySummary(record.details, record.action)
                      : null
                    const target = record.item?.title || category?.name || 'Claim review'
                    return (
                      <li className="admin-overview-activity-item" key={record.id}>
                        <span className="admin-overview-activity-dot" aria-hidden="true" />
                        <div>
                          <strong>{target}</strong>
                          <span>{formatActivityAction(record.action, record.details)}</span>
                          <small>
                            {record.actorName} <span aria-hidden="true">·</span>{' '}
                            {formatDate(record.createdAt)}
                          </small>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              <Link className="admin-inline-link" to="/admin-activity-log">
                View activity log <span aria-hidden="true">→</span>
              </Link>
            </section>
          </div>

          <div className="admin-overview-secondary">
            <section
              className="dashboard-panel admin-content-panel admin-flagged-panel"
              id="flagged"
              aria-labelledby="admin-flagged-title"
            >
              <div className="admin-panel-heading">
                <span className="admin-panel-symbol admin-panel-symbol-gold" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    {statIcons.flagged}
                  </svg>
                </span>
                <span className="admin-panel-count">
                  {overview?.flagged.count ?? (overview?.flagged.error ? 'Unavailable' : 'Loading')}
                </span>
              </div>
              <h2 id="admin-flagged-title">Flagged for review</h2>
              <p className="admin-panel-description">
                Reports marked for a closer administrator review.
              </p>
              <Link className="admin-inline-link" to="/admin-flagged-reports">
                Review flagged reports <span aria-hidden="true">→</span>
              </Link>
            </section>

            <section
              className="dashboard-panel admin-content-panel admin-categories-panel"
              id="categories"
              aria-labelledby="admin-categories-title"
            >
              <div className="admin-panel-heading">
                <span className="admin-panel-symbol admin-panel-symbol-teal" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    {statIcons.categories}
                  </svg>
                </span>
                <span className="admin-category-active-count">
                  {categoryMetric?.error
                    ? 'Unavailable'
                    : `${categoryMetric?.count ?? 'Loading'} active`}
                </span>
              </div>
              <h2 id="admin-categories-title">Category management</h2>
              <p className="admin-panel-description">
                Manage the active categories available in report forms.
              </p>
              <Link className="admin-inline-link" to="/admin-categories">
                Manage categories <span aria-hidden="true">→</span>
              </Link>
            </section>

            <section
              className="dashboard-panel admin-content-panel admin-removal-panel"
              aria-labelledby="admin-removal-title"
            >
              <div className="admin-panel-heading">
                <span className="admin-panel-symbol admin-panel-symbol-red" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    {statIcons.hidden}
                  </svg>
                </span>
                <span className="admin-safe-badge">
                  {overview?.hidden.count ?? (overview?.hidden.error ? 'Unavailable' : 'Loading')}
                  {' '}hidden
                </span>
              </div>
              <h2 id="admin-removal-title">Hidden reports</h2>
              <p className="admin-panel-description">
                Hidden reports are retained and can be restored to public view.
              </p>
              <Link className="admin-inline-link" to="/admin-reports?status=hidden">
                Review hidden reports <span aria-hidden="true">→</span>
              </Link>
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}

export default AdminDashboardPage
