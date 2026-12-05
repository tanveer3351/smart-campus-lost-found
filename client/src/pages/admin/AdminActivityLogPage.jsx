import AdminDataTable, { AdminSearchBar } from '../../components/admin/AdminListControls.jsx'
import { AdminPageHeading, AdminPrototypeNotice } from '../../components/admin/AdminPageElements.jsx'
import useAdminSearch from '../../hooks/useAdminSearch.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const actionFilters = [
  {
    name: 'action',
    label: 'Filter by action',
    options: [
      { value: '', label: 'All actions' },
      { value: 'flagged', label: 'Flagged for review' },
      { value: 'hidden', label: 'Hidden from public' },
      { value: 'restored', label: 'Restored to public' },
    ],
  },
]

const activityRecords = [
  {
    id: 'LF-1042',
    admin: 'Demo Reviewer',
    action: 'Flagged for review',
    report: 'LF-1042 · Blue water bottle',
    reason: 'Possible duplicate',
    date: 'Dec 3, 2026 · 10:15 AM',
    searchText:
      'Demo Reviewer Flagged for review LF-1042 Blue water bottle Possible duplicate Dec 3, 2026 10:15 AM',
    filters: { action: 'flagged' },
  },
  {
    id: 'LF-1017',
    admin: 'Demo Reviewer',
    action: 'Hidden from public',
    report: 'LF-1017 · Green notebook',
    reason: 'Inappropriate content',
    date: 'Dec 2, 2026 · 2:40 PM',
    searchText:
      'Demo Reviewer Hidden from public LF-1017 Green notebook Inappropriate content Dec 2, 2026 2:40 PM',
    filters: { action: 'hidden' },
  },
  {
    id: 'LF-1009',
    admin: 'Demo Reviewer',
    action: 'Restored to public',
    report: 'LF-1009 · Gray scarf',
    reason: 'Duplicate concern resolved',
    date: 'Dec 1, 2026 · 9:05 AM',
    searchText:
      'Demo Reviewer Restored to public LF-1009 Gray scarf Duplicate concern resolved Dec 1, 2026 9:05 AM',
    filters: { action: 'restored' },
  },
]

function AdminActivityLogPage() {
  useDashboardPageMetadata('Activity Log | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const search = useAdminSearch(
    activityRecords,
    'Showing demo activity. Search and filters run in this browser only.',
    actionFilters,
  )

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title="Activity Log"
          description="Keep a reviewable record of moderation decisions and the reasons behind them."
          badge="AUDIT TRAIL"
        />
        <AdminPrototypeNotice label="Demo data">
          the example activity below is for testing search only; no real actions are being
          recorded or saved.
        </AdminPrototypeNotice>

        <section
          className="dashboard-panel admin-content-panel admin-list-panel"
          aria-labelledby="activity-list-title"
        >
          <div className="admin-list-heading">
            <div>
              <p className="admin-section-kicker">ADMIN ACTION HISTORY</p>
              <h2 id="activity-list-title">Moderation events</h2>
            </div>
            <span className="admin-panel-count">Not connected</span>
          </div>
          <AdminSearchBar
            ariaLabel="Activity log filters"
            filterDefinitions={actionFilters}
            filterValues={search.filterValues}
            onFilterChange={search.updateFilter}
            onSearchChange={search.setSearchValue}
            searchLabel="Search activity"
            searchValue={search.searchValue}
            statusText={search.statusText}
            searchPlaceholder="Search actions, report ID, or reason"
          />
          <AdminDataTable
            ariaLabel="Moderation activity table"
            columns={['Admin', 'Action', 'Report', 'Reason', 'Date and time']}
            emptyTitle="No activity matches your search"
            emptyDescription="Try a different admin, action, report ID, or reason."
            hasNoResults={search.hasNoResults}
          >
            {activityRecords.map((record) => (
              <tr
                data-admin-search-item
                hidden={!search.visibleRecords.includes(record)}
                key={record.id}
              >
                <td>{record.admin}</td>
                <td>{record.action}</td>
                <td>{record.report}</td>
                <td>{record.reason}</td>
                <td>{record.date}</td>
              </tr>
            ))}
          </AdminDataTable>
        </section>

        <section className="admin-policy-card" aria-labelledby="audit-purpose-title">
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
            <h2 id="audit-purpose-title">Accountability and recovery</h2>
            <p>
              A useful audit entry records who acted, what changed, which report was affected,
              when it happened, and the admin&apos;s reason. A proper audit log should not be
              editable through the dashboard.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

export default AdminActivityLogPage
