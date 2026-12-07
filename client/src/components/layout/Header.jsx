import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import { logoutAndRedirect } from '../../utils/dashboardLogout.js'
import {
  getDashboardAccessPresentation,
  getDashboardProfilePresentation,
} from '../../utils/dashboardProfile.js'
import {
  getPublicHeaderControls,
  getPublicNavigationItems,
} from '../../utils/publicNavigation.js'

function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const accountMenuRef = useRef(null)
  const accountTriggerRef = useRef(null)
  const menuToggleRef = useRef(null)
  const location = useLocation()
  const { pathname } = location
  const navigate = useNavigate()
  const auth = useAuth()
  const dashboardAccess = getDashboardAccessPresentation({
    authenticated: auth.authenticated,
    authLoading: auth.loading,
    profileLoading: auth.profileLoading,
    profile: auth.profile,
    error: auth.error,
  })
  const verifiedRole =
    dashboardAccess.status === 'ready' ? auth.profile.role : null
  const navigationItems = getPublicNavigationItems(verifiedRole)
  const headerControls = getPublicHeaderControls({
    authenticated: auth.authenticated,
    role: verifiedRole,
  })
  const presentation = getDashboardProfilePresentation({
    user: auth.user,
    profile: auth.profile,
    authLoading: auth.loading,
    profileLoading: auth.profileLoading,
    error: auth.error,
  })
  const isFoundReportPage =
    pathname.startsWith('/found-items') ||
    pathname.startsWith('/found-item-details') ||
    pathname === '/report-found-item'
  const reportPath = isFoundReportPage ? '/report-found-item' : '/report-item'

  useEffect(() => {
    if (!accountOpen) {
      return undefined
    }

    const closeOnOutsidePointer = (event) => {
      if (!accountMenuRef.current?.contains(event.target)) {
        setAccountOpen(false)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setAccountOpen(false)
        accountTriggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [accountOpen])

  useEffect(() => {
    if (!menuOpen) {
      return undefined
    }

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuToggleRef.current?.focus()
      }
    }

    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  const closeMenus = () => {
    setMenuOpen(false)
    setAccountOpen(false)
  }

  const handleLogout = async () => {
    if (isLoggingOut) {
      return
    }

    setLogoutError('')
    setIsLoggingOut(true)
    try {
      await logoutAndRedirect({
        logout: auth.logout,
        navigate,
        onNavigate: closeMenus,
      })
    } catch (error) {
      setLogoutError(
        error?.message || 'Unable to sign out right now. Please try again.',
      )
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <header className="header">
      <nav
        className={`navbar${menuOpen ? ' menu-open' : ''}`}
        aria-label="Main navigation"
      >
        <Link
          className="logo"
          to="/"
          aria-label="SIBAU UNI Lost and Found home"
          onClick={closeMenus}
        >
          <span className="logo-text">
            <span className="logo-institution">
              SIBAU <span id="uni">UNI</span>
            </span>
          </span>
          <span className="lostfound">Lost &amp; Found</span>
        </Link>

        <div className="navlinks" id="primary-navigation-links">
          <ul>
            {navigationItems.map((item) => {
              const isCurrent = item.isCurrent(pathname)
              return (
                <li className={isCurrent ? 'active' : undefined} key={item.to}>
                  <NavLink
                    to={item.to}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={closeMenus}
                  >
                    {item.label}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="navbright">
          {headerControls.showReportAction && (
            <Link
              to={reportPath}
              id="report-icon"
              aria-current={pathname === reportPath ? 'page' : undefined}
              onClick={closeMenus}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </svg>
              <span id="report-text">Report Item</span>
            </Link>
          )}

          {headerControls.showAccountMenu ? (
            <>
              {headerControls.showNotifications && (
                <button
                  className="notifications-button"
                  type="button"
                  disabled
                  aria-label="Notifications unavailable"
                  title="Notifications are not available yet"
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
                    <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />
                  </svg>
                </button>
              )}

              <div className="account-menu" ref={accountMenuRef}>
                <button
                  ref={accountTriggerRef}
                  className="account-trigger"
                  type="button"
                  aria-label={accountOpen ? 'Close account menu' : 'Open account menu'}
                  aria-haspopup="true"
                  aria-expanded={accountOpen}
                  aria-controls="account-dropdown"
                  onClick={() => {
                    setLogoutError('')
                    setAccountOpen((open) => !open)
                  }}
                >
                  <span className="account-avatar" aria-hidden="true">
                    {presentation.initials}
                  </span>
                  <svg
                    className="account-chevron"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                <div
                  className="account-dropdown"
                  id="account-dropdown"
                  role="group"
                  aria-label="Account options"
                  hidden={!accountOpen}
                >
                  <div className="account-dropdown-profile">
                    <span className="account-avatar" aria-hidden="true">
                      {presentation.initials}
                    </span>
                    <span className="account-profile-copy">
                      <strong title={presentation.name}>
                        {presentation.name}
                      </strong>
                      <span title={presentation.email}>
                        {presentation.email}
                      </span>
                    </span>
                  </div>
                  <div className="account-dropdown-links">
                    {dashboardAccess.status === 'ready' ? (
                      <Link
                        to={dashboardAccess.dashboardPath}
                        onClick={closeMenus}
                      >
                        My Dashboard
                      </Link>
                    ) : dashboardAccess.status === 'loading' ? (
                      <span
                        className="account-disabled-link"
                        role="status"
                      >
                        My Dashboard
                        <small>{dashboardAccess.message}</small>
                      </span>
                    ) : (
                      <div className="account-dashboard-error" role="status">
                        <span>
                          My Dashboard
                          <small>{dashboardAccess.message}</small>
                        </span>
                        <button
                          className="account-profile-retry"
                          type="button"
                          disabled={auth.profileLoading}
                          onClick={() => void auth.refreshProfile()}
                        >
                          Retry
                        </button>
                      </div>
                    )}
                    <Link to="/messages" onClick={closeMenus}>
                      Support notes
                    </Link>
                  </div>
                  <button
                    className="account-sign-out"
                    type="button"
                    disabled={isLoggingOut}
                    aria-busy={isLoggingOut}
                    onClick={handleLogout}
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
                      <path d="M10 17l5-5-5-5M15 12H3" />
                      <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
                    </svg>
                    {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
                  </button>
                  {logoutError && (
                    <p className="account-logout-error" role="alert">
                      {logoutError}
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : auth.status === 'unauthenticated' ? (
            <div className="navbtns">
              <NavLink
                className="btns"
                id="login-btn"
                to="/login"
                onClick={closeMenus}
              >
                Login
              </NavLink>
              <NavLink
                className="btns"
                id="register-btn"
                to="/register"
                onClick={closeMenus}
              >
                Register
              </NavLink>
            </div>
          ) : null}
        </div>

        <button
          ref={menuToggleRef}
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation-links"
          onClick={() => {
            setAccountOpen(false)
            setMenuOpen((isOpen) => !isOpen)
          }}
        >
          {menuOpen ? '✕' : '☰'}
        </button>
      </nav>
    </header>
  )
}

export default Header
