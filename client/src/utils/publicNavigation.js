import { getDashboardPathForRole } from '../routes/routeGuardUtils.js'

const publicNavigationItems = [
  { label: 'Home', to: '/', isCurrent: (pathname) => pathname === '/' },
  {
    label: 'Lost Items',
    to: '/lost-items',
    isCurrent: (pathname) =>
      pathname.startsWith('/lost-items') ||
      pathname.startsWith('/lost-item-details') ||
      pathname === '/report-item',
  },
  {
    label: 'Found Items',
    to: '/found-items',
    isCurrent: (pathname) =>
      pathname.startsWith('/found-items') ||
      pathname.startsWith('/found-item-details') ||
      pathname === '/report-found-item',
  },
  {
    label: 'About Us',
    to: '/about-us',
    isCurrent: (pathname) => pathname === '/about-us',
  },
]

export function getPublicNavigationItems(role) {
  const dashboardPath = getDashboardPathForRole(role)
  if (!dashboardPath) {
    return publicNavigationItems
  }

  return [
    ...publicNavigationItems,
    {
      label: 'AI Potential Matches',
      to: dashboardPath,
      isCurrent: (pathname) =>
        pathname === '/user-dashboard' || pathname === '/admin-dashboard',
    },
  ]
}

export function getPublicHeaderControls({ authenticated, role }) {
  const isAuthenticated = authenticated === true
  return {
    showReportAction: isAuthenticated,
    showNotifications: isAuthenticated,
    showAccountMenu: isAuthenticated,
    dashboardPath: isAuthenticated ? getDashboardPathForRole(role) : null,
  }
}
