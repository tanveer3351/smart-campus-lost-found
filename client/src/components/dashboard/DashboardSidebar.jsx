import { Link, NavLink } from 'react-router-dom'

const navigationItems = [
  {
    label: 'Dashboard',
    to: '/user-dashboard',
    icon: (
      <>
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9v11h14V9M9 20v-7h6v7" />
      </>
    ),
  },
  {
    label: 'My Claims',
    to: '/my-claims',
    icon: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
  },
  {
    label: 'My Lost Items',
    to: '/my-lost-items',
    icon: (
      <>
        <path d="M6 3h8l5 5v13H6z" />
        <path d="M14 3v6h5M9 13h7M9 17h7" />
      </>
    ),
  },
  {
    label: 'My Found Items',
    to: '/my-found-items',
    icon: (
      <>
        <path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z" />
        <path d="m3.7 7.7 8.3 4.5 8.3-4.5M12 12.2V21" />
      </>
    ),
  },
  {
    label: 'Valuable Items',
    to: '/valuable-items',
    icon: <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />,
  },
  {
    label: 'Potential Matches',
    to: '/potential-matches',
    icon: (
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
    ),
  },
  {
    label: 'Messages',
    to: '/messages',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m4 7 8 6 8-6" />
      </>
    ),
  },
  {
    label: 'Settings',
    to: '/settings',
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path
          d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z"
          transform="translate(-1 -1) scale(.96)"
        />
      </>
    ),
  },
]

export function DashboardBrand({ className, onNavigate }) {
  return (
    <Link className={`dashboard-brand ${className}`} to="/" onClick={onNavigate}>
      <span className="dashboard-brand-mark" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 9.5 12 5l9 4.5-9 4.5-9-4.5Z" />
          <path d="M7 11.5v4c2.8 2.3 7.2 2.3 10 0v-4" />
          <path d="M21 10v5" />
        </svg>
      </span>
      <span className="dashboard-brand-copy">
        <strong>Smart Campus</strong>
        <small>LOST &amp; FOUND</small>
      </span>
    </Link>
  )
}

function DashboardSidebar({ isOpen, onNavigate }) {
  return (
    <aside
      className={`dashboard-sidebar${isOpen ? ' is-open' : ''}`}
      id="dashboard-sidebar"
      aria-label="Dashboard sidebar"
    >
      <DashboardBrand className="dashboard-sidebar-brand" onNavigate={onNavigate} />

      <nav className="dashboard-navigation" aria-label="Dashboard">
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

        <section className="dashboard-user-card" aria-label="Account status">
          <span className="dashboard-user-avatar" aria-hidden="true">
            P
          </span>
          <span className="dashboard-user-details">
            <strong>Preview User</strong>
            <small>Not signed in</small>
          </span>
          <button className="dashboard-sign-out" type="button" disabled>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 17l5-5-5-5M15 12H3" />
              <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
            <span>Sign Out</span>
          </button>
        </section>
      </div>
    </aside>
  )
}

export default DashboardSidebar
