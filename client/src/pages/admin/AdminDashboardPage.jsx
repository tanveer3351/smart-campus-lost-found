import { Link } from 'react-router-dom'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import '../../styles/admin-dashboard.css'

function AdminDashboardPage() {
  useDashboardPageMetadata('Admin Dashboard | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content" id="overview">
        <header className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">ADMIN CONTROL CENTER</p>
            <h1>Admin Dashboard</h1>
            <p className="admin-page-description">
              Review campus reports and keep lost-and-found listings trustworthy.
            </p>
          </div>
          <span className="admin-mode-badge">
            <span aria-hidden="true" />
            ADMIN OVERVIEW
          </span>
        </header>

        <div className="admin-prototype-notice" role="note">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 8h.01" />
          </svg>
          <p>
            <strong>Frontend prototype:</strong> report data and moderation actions are not
            connected or saved yet.
          </p>
        </div>

        <section className="admin-stat-grid" aria-label="Report overview">
          <article className="admin-stat-card">
            <span className="admin-stat-icon admin-stat-icon-blue" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 3h8l5 5v13H6z" />
                <path d="M14 3v6h5M9 13h7M9 17h7" />
              </svg>
            </span>
            <span className="admin-stat-label">REPORTS TO REVIEW</span>
            <strong className="admin-stat-value" aria-label="Not connected">
              —
            </strong>
            <small>Waiting for report data</small>
          </article>
          <article className="admin-stat-card">
            <span className="admin-stat-icon admin-stat-icon-gold" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 21V4" />
                <path d="M5 4c5-3 9 3 14 0v11c-5 3-9-3-14 0" />
              </svg>
            </span>
            <span className="admin-stat-label">FLAGGED FOR REVIEW</span>
            <strong className="admin-stat-value" aria-label="Not connected">
              —
            </strong>
            <small>Requires a closer look</small>
          </article>
          <article className="admin-stat-card">
            <span className="admin-stat-icon admin-stat-icon-red" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" />
              </svg>
            </span>
            <span className="admin-stat-label">HIDDEN FROM PUBLIC</span>
            <strong className="admin-stat-value" aria-label="Not connected">
              —
            </strong>
            <small>Can be restored by an admin</small>
          </article>
          <article className="admin-stat-card">
            <span className="admin-stat-icon admin-stat-icon-teal" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="8" height="8" rx="1.5" />
                <rect x="13" y="3" width="8" height="8" rx="1.5" />
                <rect x="3" y="13" width="8" height="8" rx="1.5" />
                <rect x="13" y="13" width="8" height="8" rx="1.5" />
              </svg>
            </span>
            <span className="admin-stat-label">CATEGORIES</span>
            <strong className="admin-stat-value" aria-label="Not connected">
              —
            </strong>
            <small>Shared category data not connected</small>
          </article>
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
                <span className="admin-panel-count">Not connected</span>
              </div>
              <div className="admin-empty-state" role="status">
                <span className="admin-empty-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M6 3h8l5 5v13H6z" />
                    <path d="M14 3v6h5M9 14h6" />
                  </svg>
                </span>
                <strong>Report queue is not connected yet</strong>
                <p>
                  Once reports are stored in a shared backend, new submissions will appear here
                  for review.
                </p>
              </div>
              <Link className="admin-inline-link" to="/admin-reports">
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
              <div className="admin-activity-empty">
                <span className="admin-activity-dot" aria-hidden="true" />
                <p>
                  Moderation history will be recorded here, including the admin, action, and
                  reason.
                </p>
              </div>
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
                <span
                  className="admin-panel-symbol admin-panel-symbol-gold"
                  aria-hidden="true"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 21V4" />
                    <path d="M5 4c5-3 9 3 14 0v11c-5 3-9-3-14 0" />
                  </svg>
                </span>
                <span className="admin-panel-count">Not connected</span>
              </div>
              <h2 id="admin-flagged-title">Flagged for review</h2>
              <p className="admin-panel-description">
                Flagging asks for a closer look. It does not accuse the reporter or remove the
                listing.
              </p>
              <div className="admin-panel-note">
                Add a reason when flagging so the next reviewer knows what to check.
              </div>
              <Link className="admin-inline-link" to="/admin-flagged-reports">
                Open flagged review <span aria-hidden="true">→</span>
              </Link>
            </section>

            <section
              className="dashboard-panel admin-content-panel admin-categories-panel"
              id="categories"
              aria-labelledby="admin-categories-title"
            >
              <div className="admin-panel-heading">
                <span
                  className="admin-panel-symbol admin-panel-symbol-teal"
                  aria-hidden="true"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="3" width="8" height="8" rx="1.5" />
                    <rect x="13" y="3" width="8" height="8" rx="1.5" />
                    <rect x="3" y="13" width="8" height="8" rx="1.5" />
                    <rect x="13" y="13" width="8" height="8" rx="1.5" />
                  </svg>
                </span>
                <span className="admin-coming-soon">COMING NEXT</span>
              </div>
              <h2 id="admin-categories-title">Category management</h2>
              <p className="admin-panel-description">
                A shared category source is needed before admins can safely add, rename, or
                retire categories.
              </p>
              <Link className="admin-inline-link" to="/admin-categories">
                View categories <span aria-hidden="true">→</span>
              </Link>
            </section>

            <section
              className="dashboard-panel admin-content-panel admin-removal-panel"
              aria-labelledby="admin-removal-title"
            >
              <div className="admin-panel-heading">
                <span
                  className="admin-panel-symbol admin-panel-symbol-red"
                  aria-hidden="true"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" />
                  </svg>
                </span>
                <span className="admin-safe-badge">RESTORABLE</span>
              </div>
              <h2 id="admin-removal-title">Remove from public view</h2>
              <p className="admin-panel-description">
                Keep removed reports for review and possible restoration. Permanent deletion is
                not the default.
              </p>
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}

export default AdminDashboardPage
