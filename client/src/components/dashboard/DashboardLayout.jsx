import { useEffect, useRef, useState } from 'react'
import { Outlet } from 'react-router-dom'
import DashboardSidebar, { DashboardBrand } from './DashboardSidebar.jsx'

function DashboardLayout() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuToggleRef = useRef(null)

  useEffect(() => {
    const bodyHadDashboardClass = document.body.classList.contains('dashboard-page')
    document.body.classList.add('dashboard-page')

    return () => {
      if (!bodyHadDashboardClass) {
        document.body.classList.remove('dashboard-page')
      }
    }
  }, [])

  useEffect(() => {
    if (!isMenuOpen) {
      return undefined
    }

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        menuToggleRef.current?.focus()
        setIsMenuOpen(false)
      }
    }

    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [isMenuOpen])

  const closeMenu = () => {
    if (isMenuOpen) {
      menuToggleRef.current?.focus()
    }
    setIsMenuOpen(false)
  }

  return (
    <>
      <header className="dashboard-mobile-bar">
        <DashboardBrand className="dashboard-mobile-brand" onNavigate={closeMenu} />
        <button
          ref={menuToggleRef}
          className="dashboard-menu-toggle"
          type="button"
          aria-label={isMenuOpen ? 'Close dashboard navigation' : 'Open dashboard navigation'}
          aria-expanded={isMenuOpen}
          aria-controls="dashboard-sidebar"
          onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </header>
      <DashboardSidebar isOpen={isMenuOpen} onNavigate={closeMenu} />
      <Outlet />
    </>
  )
}

export default DashboardLayout
