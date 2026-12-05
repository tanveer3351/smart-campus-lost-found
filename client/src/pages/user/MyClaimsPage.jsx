import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

function ClaimsDropdown({ label, sort = false }) {
  return (
    <button
      className={`claims-control${sort ? ' claims-sort-dropdown' : ''}`}
      type="button"
      aria-label={`${label} unavailable until claim data is connected`}
      aria-describedby="claim-data-note"
      disabled
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {sort ? (
          <path d="M8 4v15m0 0-4-4m4 4 4-4M16 20V5m0 0-4 4m4-4 4 4" />
        ) : (
          <path d="M4 5h16l-6.5 7.5V19l-3 1v-7.5L4 5Z" />
        )}
      </svg>
      <span className="claims-control-label">Unavailable</span>
    </button>
  )
}

function MyClaimsPage() {
  useDashboardPageMetadata('My Claims | Smart Campus Lost & Found', ['claims-page'])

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
              <p>Claim data is not connected</p>
            </span>
          </div>
          <div className="claims-toolbar" role="group" aria-label="Claim filters">
            <ClaimsDropdown label="Filter claims by status" />
            <ClaimsDropdown label="Sort claims" sort />
          </div>
        </header>

        <p className="preview-unavailable-note" id="claim-data-note" role="status">
          Claims cannot be submitted, loaded, or tracked in this frontend preview.
        </p>

        <section className="claims-empty-state" role="status" aria-label="Claim data unavailable">
          <span className="claims-empty-icon" aria-hidden="true">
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
          <h2>Claim history is unavailable</h2>
          <p>Claim records will appear here after account and claim services are connected.</p>
        </section>
      </div>
    </main>
  )
}

export default MyClaimsPage
