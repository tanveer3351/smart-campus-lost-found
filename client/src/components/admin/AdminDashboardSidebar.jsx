import { Link, NavLink } from 'react-router-dom'
import { DashboardBrand } from '../dashboard/DashboardSidebar.jsx'

const navigationItems = [
  {
    label: 'Overview',
    to: '/admin-dashboard#overview',
    icon: (
      <>
        <rect x="3" y="3" width="8" height="8" rx="1.5" />
        <rect x="13" y="3" width="8" height="5" rx="1.5" />
        <rect x="13" y="10" width="8" height="11" rx="1.5" />
        <rect x="3" y="13" width="8" height="8" rx="1.5" />
      </>
    ),
  },
  {
    label: 'Reports',
    to: '/admin-reports',
    icon: (
      <>
        <path d="M6 3h8l5 5v13H6z" />
        <path d="M14 3v6h5M9 13h7M9 17h7" />
      </>
    ),
  },
  {
    label: 'Flagged Review',
    to: '/admin-flagged-reports',
    icon: (
      <>
        <path d="M5 21V4" />
        <path d="M5 4c5-3 9 3 14 0v11c-5 3-9-3-14 0" />
      </>
    ),
  },
  {
    label: 'Categories',
    to: '/admin-categories',
    icon: (
      <>
        <rect x="3" y="3" width="8" height="8" rx="1.5" />
        <rect x="13" y="3" width="8" height="8" rx="1.5" />
        <rect x="3" y="13" width="8" height="8" rx="1.5" />
        <rect x="13" y="13" width="8" height="8" rx="1.5" />
      </>
    ),
  },
  {
    label: 'Activity Log',
    to: '/admin-activity-log',
    icon: (
      <>
        <path d="M4 19V5M4 19h17" />
        <path d="m7 15 4-4 3 2 6-7" />
      </>
    ),
  },
]

function AdminDashboardSidebar({ isOpen, onNavigate }) {
  return (
    <aside
      className={`dashboard-sidebar${isOpen ? ' is-open' : ''}`}
      id="dashboard-sidebar"
      aria-label="Admin dashboard sidebar"
    >
      <DashboardBrand className="dashboard-sidebar-brand" onNavigate={onNavigate} />

      <nav className="dashboard-navigation" aria-label="Admin dashboard">
        {navigationItems.map(({ label, to, icon }) => (
          <NavLink
            className={({ isActive }) =>
              `dashboard-nav-item${isActive ? ' is-current' : ''}`
            }
            to={to}
            end
            key={to}
            onClick={onNavigate}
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
              {icon}
            </svg>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="dashboard-sidebar-footer">
        <Link className="dashboard-public-link" to="/user-dashboard" onClick={onNavigate}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m3 10 9-7 9 7" />
            <path d="M5 9v11h14V9M9 20v-7h6v7" />
          </svg>
          <span>USER DASHBOARD</span>
        </Link>
        <Link className="dashboard-public-link" to="/" onClick={onNavigate}>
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
            <path d="M3.5 12h17M12 3c2.2 2.4 3.3 5.4 3.3 9s-1.1 6.6-3.3 9c-2.2-2.4-3.3-5.4-3.3-9S9.8 5.4 12 3Z" />
          </svg>
          <span>PUBLIC WEBSITE</span>
          <svg
            className="dashboard-external-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 5h5v5M19 5l-8 8" />
            <path d="M18 13v5H5V6h5" />
          </svg>
        </Link>
        <section className="dashboard-user-card" aria-label="Admin workspace">
          <span className="dashboard-user-avatar" aria-hidden="true">
            A
          </span>
          <span className="dashboard-user-details">
            <strong>Admin Workspace</strong>
            <small>Prototype mode</small>
          </span>
        </section>
      </div>
    </aside>
  )
}

export default AdminDashboardSidebar
