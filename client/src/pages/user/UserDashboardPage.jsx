import { Link } from 'react-router-dom'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

function UserDashboardPage() {
  useDashboardPageMetadata('User Dashboard | Smart Campus Lost & Found', [])

  return (
    <main className="dashboard-main">
      <div className="dashboard-layout">
      <div className="dashboard-primary-column">
        <section className="dashboard-welcome" aria-labelledby="dashboard-welcome-title">
          <div className="dashboard-welcome-copy">
            <div className="dashboard-identity-line">
              <span className="dashboard-role-badge">PREVIEW</span>
            </div>
            <h1 id="dashboard-welcome-title">Student Dashboard</h1>
            <p>
              Account, claim, match, and notification data are not connected in this frontend
              preview.
            </p>
          </div>
          <div className="dashboard-summary" aria-label="Claim summary">
            <article className="dashboard-summary-card is-highlighted">
              <strong aria-label="Unavailable">N/A</strong>
              <span>ACTIVE CLAIMS</span>
            </article>
            <article className="dashboard-summary-card">
              <strong aria-label="Unavailable">N/A</strong>
              <span>CLAIM HISTORY</span>
            </article>
          </div>
        </section>

        <section
          className="dashboard-matches"
          id="dashboard-matches"
          aria-labelledby="dashboard-matches-title"
        >
          <h2 id="dashboard-matches-title">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" />
              <path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14ZM5 16l.7 1.8L7.5 18l-1.8.7L5 20.5l-.7-1.8L2.5 18l1.8-.2L5 16Z" />
            </svg>
            Potential Matches
          </h2>
          <div className="dashboard-empty-matches" role="status">
            <span className="dashboard-empty-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z" />
                <path d="m19 14 .7 2.3L22 17l-2.3.7L19 20l-.7-2.3L16 17l2.3-.7L19 14Z" />
              </svg>
            </span>
            <div className="dashboard-empty-copy">
              <p className="dashboard-empty-title">Matching is not active yet</p>
              <p className="dashboard-empty-description">
                Item matching requires connected report data and a matching service.
              </p>
            </div>
          </div>
        </section>
      </div>

      <aside className="dashboard-secondary-column" aria-label="Updates and help">
        <section
          className="dashboard-panel dashboard-updates"
          aria-labelledby="dashboard-updates-title"
        >
          <h2 id="dashboard-updates-title">
            <span className="dashboard-panel-icon dashboard-updates-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />
              </svg>
            </span>
            Updates
          </h2>
          <div className="dashboard-updates-empty">
            <span className="dashboard-panel-icon dashboard-sparkle-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z" />
                <path d="m19 14 .7 2.3L22 17l-2.3.7L19 20l-.7-2.3L16 17l2.3-.7L19 14Z" />
              </svg>
            </span>
            <strong>No updates yet</strong>
            <p>Notifications are not connected in this frontend preview.</p>
          </div>
          <button className="dashboard-view-updates" type="button" disabled>
            NOTIFICATIONS UNAVAILABLE
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </section>

        <Link className="dashboard-panel dashboard-messages" to="/messages">
          <span className="dashboard-panel-icon dashboard-message-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m4 7 8 6 8-6" />
            </svg>
          </span>
          <span className="dashboard-message-copy">
            <strong>Messages</strong>
            <small>Save a local support request; chat is not connected</small>
          </span>
        </Link>

        <section className="dashboard-panel dashboard-security" aria-labelledby="dashboard-security-title">
          <h2 id="dashboard-security-title">Security Help</h2>
          <p>Visit the main security office or contact support for advanced claim inquiries.</p>
          <a href="mailto:info@iba-suk.edu.pk">OPEN SUPPORT DESK</a>
        </section>
      </aside>
      </div>
    </main>
  )
}

export default UserDashboardPage
