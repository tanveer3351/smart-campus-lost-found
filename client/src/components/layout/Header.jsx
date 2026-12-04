import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'

const navigationItems = [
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

function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const isFoundReportPage =
    pathname === '/found-items' || pathname === '/report-found-item'
  const reportPath = isFoundReportPage ? '/report-found-item' : '/report-item'
  const reportLabel = isFoundReportPage ? 'Report Found Item' : 'Report Items'

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="header">
      <nav
        className={`navbar${menuOpen ? ' menu-open' : ''}`}
        aria-label="Main navigation"
      >
        <Link className="logo" to="/" aria-label="SIBAUNI Lost and Found home" onClick={closeMenu}>
          <span className="logo-text">
            <h2>
              SIBA<span id="uni">UNI</span>
            </h2>
          </span>
          <h3 className="lostfound">Lost &amp; Found</h3>
        </Link>

        <div className="navlinks">
          <ul>
            {navigationItems.map((item) => {
              const isCurrent = item.isCurrent(pathname)
              return (
                <li className={isCurrent ? 'active' : undefined} key={item.to}>
                  <NavLink
                    to={item.to}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={closeMenu}
                  >
                    {item.label}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="navbright">
          <Link
            to={reportPath}
            id="report-icon"
            aria-current={pathname === reportPath ? 'page' : undefined}
            onClick={closeMenu}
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
            <h3 id="report-text">{reportLabel}</h3>
          </Link>

          <div className="navbtns">
            <NavLink
              className="btns"
              id="login-btn"
              to="/login"
              onClick={closeMenu}
            >
              Login
            </NavLink>
            <NavLink
              className="btns"
              id="register-btn"
              to="/register"
              onClick={closeMenu}
            >
              Register
            </NavLink>
          </div>
        </div>

        <button
          className="menu-toggle"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
        >
          {menuOpen ? '✕' : '☰'}
        </button>
      </nav>
    </header>
  )
}

export default Header
