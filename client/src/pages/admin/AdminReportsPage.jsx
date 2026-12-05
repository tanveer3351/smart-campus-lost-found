import { Link } from 'react-router-dom'
import AdminDataTable, { AdminSearchBar } from '../../components/admin/AdminListControls.jsx'
import { AdminPageHeading, AdminPrototypeNotice } from '../../components/admin/AdminPageElements.jsx'
import useAdminSearch from '../../hooks/useAdminSearch.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const reportFilters = [
  {
    name: 'status',
    label: 'Filter by report status',
    options: [
      { value: '', label: 'All statuses' },
      { value: 'awaiting', label: 'Awaiting review' },
      { value: 'flagged', label: 'Flagged' },
      { value: 'hidden', label: 'Hidden from public' },
    ],
  },
  {
    name: 'type',
    label: 'Filter by report type',
    options: [
      { value: '', label: 'All types' },
      { value: 'lost', label: 'Lost' },
      { value: 'found', label: 'Found' },
    ],
  },
]

const reports = [
  {
    id: 'LF-1042',
    title: 'Blue water bottle',
    meta: 'LF-1042 · Other · Library',
    type: 'Lost',
    date: 'Dec 3, 2026',
    status: 'Awaiting review',
    statusClass: 'admin-status-pending',
    action: 'Review unavailable',
    searchText:
      'Blue water bottle LF-1042 Other Library Lost Dec 3, 2026 Awaiting review Review unavailable',
    filters: { status: 'awaiting', type: 'lost' },
  },
  {
    id: 'LF-1038',
    title: 'Black backpack',
    meta: 'LF-1038 · Bag · Student Center',
    type: 'Found',
    date: 'Dec 2, 2026',
    status: 'Flagged',
    statusClass: 'admin-status-flagged',
    action: 'Review unavailable',
    searchText:
      'Black backpack LF-1038 Bag Student Center Found Dec 2, 2026 Flagged Review unavailable',
    filters: { status: 'flagged', type: 'found' },
  },
  {
    id: 'LF-1021',
    title: 'Silver key ring',
    meta: 'LF-1021 · Keys · Main Cafeteria',
    type: 'Lost',
    date: 'Nov 30, 2026',
    status: 'Hidden from public',
    statusClass: 'admin-status-hidden',
    action: 'Restore unavailable',
    searchText:
      'Silver key ring LF-1021 Keys Main Cafeteria Lost Nov 30, 2026 Hidden from public Restore unavailable',
    filters: { status: 'hidden', type: 'lost' },
  },
]

function AdminReportsPage() {
  useDashboardPageMetadata('Reports | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const search = useAdminSearch(
    reports,
    'Showing demo reports. Search and filters run in this browser only.',
    reportFilters,
  )

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title="Reports"
          description="Review campus lost-and-found submissions and their moderation status."
          badge="REPORT MANAGEMENT"
        />
        <AdminPrototypeNotice label="Demo data">
          the example reports below are for testing search only; real submissions and moderation
          actions are not connected or saved.
        </AdminPrototypeNotice>

        <section
          className="dashboard-panel admin-content-panel admin-list-panel"
          aria-labelledby="reports-list-title"
        >
          <div className="admin-list-heading">
            <div>
              <p className="admin-section-kicker">ALL SUBMISSIONS</p>
              <h2 id="reports-list-title">Report queue</h2>
            </div>
            <span className="admin-panel-count">Not connected</span>
          </div>
          <AdminSearchBar
            ariaLabel="Report filters"
            filterDefinitions={reportFilters}
            filterValues={search.filterValues}
            onFilterChange={search.updateFilter}
            onSearchChange={search.setSearchValue}
            searchLabel="Search reports"
            searchValue={search.searchValue}
            statusText={search.statusText}
            searchPlaceholder="Search title, ID, category, or location"
          />
          <AdminDataTable
            ariaLabel="Reports table"
            columns={['Report', 'Type', 'Submitted', 'Status', 'Actions']}
            emptyTitle="No reports match your search"
            emptyDescription="Try a different title, report ID, location, status, or type."
            hasNoResults={search.hasNoResults}
          >
            {reports.map((report) => (
              <tr
                data-admin-search-item
                hidden={!search.visibleRecords.includes(report)}
                key={report.id}
              >
                <td>
                  <span className="admin-record-title">{report.title}</span>
                  <span className="admin-record-meta">{report.meta}</span>
                </td>
                <td>{report.type}</td>
                <td>{report.date}</td>
                <td>
                  <span className={`admin-status-pill ${report.statusClass}`}>{report.status}</span>
                </td>
                <td>
                  <button className="admin-row-action" type="button" disabled>
                    {report.action}
                  </button>
                </td>
              </tr>
            ))}
          </AdminDataTable>
        </section>

        <section className="admin-policy-card" aria-labelledby="report-actions-title">
          <span className="admin-panel-symbol admin-panel-symbol-blue" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <div>
            <h2 id="report-actions-title">Moderate with a record</h2>
            <p>
              When report actions are connected, admins will be able to flag a report for closer
              review or hide it from public view with a reason. Hiding will be reversible;
              permanent deletion is not the default.
            </p>
          </div>
          <Link className="admin-inline-link" to="/admin-activity-log">
            View activity log <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>
    </main>
  )
}

export default AdminReportsPage
