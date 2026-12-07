import { Link } from 'react-router-dom'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

function PotentialMatchesPage() {
  useDashboardPageMetadata('Potential Matches | Smart Campus Lost & Found', [
    'potential-matches-page',
  ])

  return (
    <main className="dashboard-main potential-main">
      <div className="potential-content">
        <header className="potential-page-header">
          <nav className="potential-breadcrumb" aria-label="Breadcrumb">
            <Link to="/user-dashboard">DASHBOARD</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">POTENTIAL MATCHES</span>
          </nav>
          <div className="potential-heading-row">
            <span className="potential-heading-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" />
                <path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z" />
              </svg>
            </span>
            <div className="potential-title-copy">
              <div className="potential-title-line">
                <h1>Potential Matches</h1>
                <span className="potential-status-badge">
                  <span aria-hidden="true" />
                  Not active
                </span>
              </div>
              <p>See possible connections between lost and found reports.</p>
            </div>
          </div>
        </header>

        <section
          className="potential-empty-state"
          role="status"
          aria-labelledby="potential-empty-title"
        >
          <span className="potential-empty-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" />
              <path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z" />
            </svg>
          </span>
          <span className="potential-empty-eyebrow">Feature status</span>
          <h2 id="potential-empty-title">Automated matching isn't connected yet</h2>
          <p id="potential-empty-description">
            Potential matches will appear once a matching service is connected.
            You can still browse all reported lost and found items in the meantime.
          </p>
          <div className="potential-empty-actions">
            <Link className="potential-action-link is-primary" to="/found-items">
              Browse found items
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </Link>
            <Link className="potential-action-link" to="/lost-items">
              Browse lost items
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}

export default PotentialMatchesPage
