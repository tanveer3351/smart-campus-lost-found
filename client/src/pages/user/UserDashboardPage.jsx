import { useEffect } from 'react'
import { Link } from 'react-router-dom'

function UserDashboardPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'User Dashboard | Smart Campus Lost & Found'
    return () => {
      document.title = previousTitle
    }
  }, [])

  return (
    <div className="dashboard-layout">
      <div className="dashboard-primary-column">
        <section className="dashboard-welcome" aria-labelledby="dashboard-welcome-title">
          <div className="dashboard-welcome-copy">
            <div className="dashboard-identity-line">
              <span className="dashboard-role-badge">STUDENT</span>
              <span className="dashboard-verified">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                Verified ID: IT65858595
              </span>
            </div>
            <h1 id="dashboard-welcome-title">Welcome back, Tanveer!</h1>
            <p>
              You have <strong className="dashboard-claim-count">0 active claims</strong>{' '}
              being processed. AI is heavily monitoring for new potential matches.
            </p>
          </div>
          <div className="dashboard-summary" aria-label="Claim summary">
            <article className="dashboard-summary-card is-highlighted">
              <strong>0</strong>
              <span>ACTIVE</span>
            </article>
            <article className="dashboard-summary-card">
              <strong>0</strong>
              <span>HISTORY</span>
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
            AI Found Matches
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
              <p className="dashboard-empty-title">No active matches yet</p>
              <p className="dashboard-empty-description">
                Potential matches will appear here when available.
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
            <p>AI is monitoring for potential matches.</p>
          </div>
          <button className="dashboard-view-updates" type="button">
            VIEW ALL NOTIFICATIONS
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
            <small>Chat with admin about your claims</small>
          </span>
        </Link>

        <section className="dashboard-panel dashboard-security" aria-labelledby="dashboard-security-title">
          <h2 id="dashboard-security-title">Security Help</h2>
          <p>Visit the main security office or contact support for advanced claim inquiries.</p>
          <a href="mailto:info@iba-suk.edu.pk">OPEN SUPPORT DESK</a>
        </section>
      </aside>
    </div>
  )
}

export default UserDashboardPage
