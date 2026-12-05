import { Link } from 'react-router-dom'
import AdminDataTable, { AdminSearchBar } from '../../components/admin/AdminListControls.jsx'
import { AdminPageHeading, AdminPrototypeNotice } from '../../components/admin/AdminPageElements.jsx'
import useAdminSearch from '../../hooks/useAdminSearch.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const reviewFilters = [
  {
    name: 'review',
    label: 'Filter by review state',
    options: [
      { value: '', label: 'All review states' },
      { value: 'open', label: 'Open' },
      { value: 'in-review', label: 'In review' },
    ],
  },
]

const flaggedReports = [
  {
    id: 'LF-1042',
    title: 'Blue water bottle',
    meta: 'LF-1042 · Lost · Library',
    reason: 'Possible duplicate',
    admin: 'Demo Reviewer',
    status: 'Open',
    statusClass: 'admin-status-flagged',
    searchText:
      'Blue water bottle LF-1042 Lost Library Possible duplicate Demo Reviewer Open Review unavailable',
    filters: { review: 'open' },
  },
  {
    id: 'LF-1038',
    title: 'Black backpack',
    meta: 'LF-1038 · Found · Student Center',
    reason: 'Details need clarification',
    admin: 'Demo Reviewer',
    status: 'In review',
    statusClass: 'admin-status-pending',
    searchText:
      'Black backpack LF-1038 Found Student Center Details need clarification Demo Reviewer In review Review unavailable',
    filters: { review: 'in-review' },
  },
]

function AdminFlaggedReportsPage() {
  useDashboardPageMetadata('Flagged Review | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const search = useAdminSearch(
    flaggedReports,
    'Showing demo flags. Search and filters run in this browser only.',
    reviewFilters,
  )

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title="Flagged Review"
          description="Give reports marked for additional attention a careful, documented review."
          badge="INTERNAL REVIEW"
        />
        <AdminPrototypeNotice label="Demo data">
          these example flags are for testing search only; no real records or review decisions
          are connected or saved.
        </AdminPrototypeNotice>

        <section
          className="dashboard-panel admin-content-panel admin-list-panel"
          aria-labelledby="flagged-list-title"
        >
          <div className="admin-list-heading">
            <div>
              <p className="admin-section-kicker">NEEDS ADDITIONAL ATTENTION</p>
              <h2 id="flagged-list-title">Flagged reports</h2>
            </div>
            <span className="admin-panel-count">Not connected</span>
          </div>
          <AdminSearchBar
            ariaLabel="Flagged report filters"
            filterDefinitions={reviewFilters}
            filterValues={search.filterValues}
            onFilterChange={search.updateFilter}
            onSearchChange={search.setSearchValue}
            searchLabel="Search flagged reports"
            searchValue={search.searchValue}
            statusText={search.statusText}
            searchPlaceholder="Search report, reason, or admin"
          />
          <AdminDataTable
            ariaLabel="Flagged reports table"
            columns={[
              'Report',
              'Review reason',
              'Flagged by admin',
              'Review status',
              'Next step',
            ]}
            emptyTitle="No flagged reports match your search"
            emptyDescription="Try a different report, review reason, admin, or review state."
            hasNoResults={search.hasNoResults}
          >
            {flaggedReports.map((report) => (
              <tr
                data-admin-search-item
                hidden={!search.visibleRecords.includes(report)}
                key={report.id}
              >
                <td>
                  <span className="admin-record-title">{report.title}</span>
                  <span className="admin-record-meta">{report.meta}</span>
                </td>
                <td>{report.reason}</td>
                <td>{report.admin}</td>
                <td>
                  <span className={`admin-status-pill ${report.statusClass}`}>{report.status}</span>
                </td>
                <td>
                  <button className="admin-row-action" type="button" disabled>
                    Review unavailable
                  </button>
                </td>
              </tr>
            ))}
          </AdminDataTable>
        </section>

        <div className="admin-guidance-grid">
          <section className="admin-policy-card" aria-labelledby="flag-purpose-title">
            <span className="admin-panel-symbol admin-panel-symbol-gold" aria-hidden="true">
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
            <div>
              <h2 id="flag-purpose-title">A flag is a request to check, not a verdict</h2>
              <p>
                It does not prove a report is false, accuse its owner, or remove it from public
                view. Record a clear reason and review the report before deciding what to do.
              </p>
            </div>
          </section>
          <section
            className="dashboard-panel admin-content-panel admin-reason-panel"
            aria-labelledby="review-reasons-title"
          >
            <p className="admin-section-kicker">EXAMPLES TO CHECK</p>
            <h2 id="review-reasons-title">Possible review reasons</h2>
            <ul className="admin-reason-list">
              <li>Possible duplicate or spam</li>
              <li>Details seem misleading or inconsistent</li>
              <li>Content may be inappropriate</li>
            </ul>
            <p className="admin-panel-description">
              These are prompts for human review, not automatic moderation rules.
            </p>
          </section>
        </div>
        <Link className="admin-back-link" to="/admin-reports">
          Go to all reports <span aria-hidden="true">→</span>
        </Link>
      </div>
    </main>
  )
}

export default AdminFlaggedReportsPage
