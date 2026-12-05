import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import { logoutAndRedirect } from '../../utils/dashboardLogout.js'
import { getDashboardProfilePresentation } from '../../utils/dashboardProfile.js'

function DashboardAccountCard({ onNavigate }) {
  const navigate = useNavigate()
  const { user, profile, loading, profileLoading, error, logout } = useAuth()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const presentation = getDashboardProfilePresentation({
    user,
    profile,
    authLoading: loading,
    profileLoading,
    error,
  })

  const handleLogout = async () => {
    if (isLoggingOut) {
      return
    }

    setLogoutError('')
    setIsLoggingOut(true)
    try {
      await logoutAndRedirect({ logout, navigate, onNavigate })
    } catch (logoutFailure) {
      setLogoutError(
        logoutFailure?.message || 'Unable to sign out right now. Please try again.',
      )
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <section
      className="dashboard-user-card"
      aria-label="Signed-in account"
      aria-busy={presentation.isLoading || isLoggingOut}
    >
      <span className="dashboard-user-avatar" aria-hidden="true">
        {presentation.initials}
      </span>
      <span className="dashboard-user-details">
        <strong>{presentation.name}</strong>
        <small title={presentation.email}>{presentation.email}</small>
        <small title={presentation.detail}>{presentation.detail}</small>
      </span>
      <button
        className="dashboard-sign-out"
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        aria-busy={isLoggingOut}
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
        <span>{isLoggingOut ? 'Signing Out...' : 'Sign Out'}</span>
      </button>
      {logoutError && (
        <p className="dashboard-logout-error" role="alert">
          {logoutError}
        </p>
      )}
    </section>
  )
}

export default DashboardAccountCard
