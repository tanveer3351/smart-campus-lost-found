import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import useAuth from '../../hooks/useAuth.js'
import { getMyClaimSummary } from '../../services/api/claimsService.js'

const claimActivityLabels = {
  pending: 'Submitted for review',
  under_review: 'Under review',
  needs_information: 'Reviewer requested more information',
  approved: 'Claim approved',
  rejected: 'Claim rejected',
}

function formatClaimDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })
}

function UserDashboardPage() {
  useDashboardPageMetadata('User Dashboard | Smart Campus Lost & Found', [])

  const { profile } = useAuth()
  const [summary, setSummary] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadVersion, setReloadVersion] = useState(0)
  const hasLoaded = useRef(false)

  useEffect(() => {
    let active = true
    let controller

    const loadSummary = async () => {
      controller?.abort()
      controller = new AbortController()
      if (!hasLoaded.current) {
        setIsLoading(true)
      }
      setLoadError('')

      try {
        const result = await getMyClaimSummary({ signal: controller.signal })
        if (!active || controller.signal.aborted) {
          return
        }
        setSummary(result)
        hasLoaded.current = true
      } catch (error) {
        if (!active || controller.signal.aborted || error?.code === 'REQUEST_ABORTED') {
          return
        }
        setLoadError('Claim activity could not be loaded.')
      } finally {
        if (active && !controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    const handleFocus = () => {
      void loadSummary()
    }

    void loadSummary()
    window.addEventListener('focus', handleFocus)
    return () => {
      active = false
      window.removeEventListener('focus', handleFocus)
      controller?.abort()
    }
  }, [reloadVersion])

  const profileName =
    typeof profile?.fullName === 'string' ? profile.fullName.trim() : ''
  const firstName = profileName.split(/\s+/).filter(Boolean)[0]
  const activeClaims = Number.isSafeInteger(summary?.activeClaims)
    ? summary.activeClaims.toLocaleString()
    : isLoading
      ? '...'
      : '--'
  const claimHistory = Number.isSafeInteger(summary?.claimHistory)
    ? summary.claimHistory.toLocaleString()
    : isLoading
      ? '...'
      : '--'
  const recentActivity = Array.isArray(summary?.recentActivity)
    ? summary.recentActivity
    : []

  return (
    <main className="dashboard-main">
      <div className="dashboard-layout">
      <div className="dashboard-primary-column">
        <section className="dashboard-welcome" aria-labelledby="dashboard-welcome-title">
          <div className="dashboard-welcome-copy">
            <div className="dashboard-identity-line">
              <span className="dashboard-role-badge">YOUR CAMPUS ACCOUNT</span>
            </div>
            <h1 id="dashboard-welcome-title">
              {firstName ? `Welcome back, ${firstName}` : 'Student Dashboard'}
            </h1>
            <p>Track your claims and recent progress from one place.</p>
            {loadError && (
              <div className="dashboard-summary-error" role="alert">
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={() => setReloadVersion((version) => version + 1)}
                >
                  Retry
                </button>
              </div>
            )}
          </div>
          <div className="dashboard-summary" aria-label="Claim summary">
            <Link
              className="dashboard-summary-card is-highlighted"
              to="/my-claims"
              aria-label={`${activeClaims} active claims. View your claims.`}
            >
              <strong>{activeClaims}</strong>
              <span>ACTIVE CLAIMS</span>
            </Link>
            <Link
              className="dashboard-summary-card"
              to="/my-claims"
              aria-label={`${claimHistory} claims in history. View your claims.`}
            >
              <strong>{claimHistory}</strong>
              <span>CLAIM HISTORY</span>
            </Link>
          </div>
        </section>

        <section
          className="dashboard-matches"
          id="dashboard-matches"
          aria-labelledby="dashboard-matches-title"
        >
          <h2 id="dashboard-matches-title">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" />
              <path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14ZM5 16l.7 1.8L7.5 18l-1.8.7L5 20.5l-.7-1.8L2.5 18l1.8-.2L5 16Z" />
            </svg>
            Potential Matches
          </h2>
          <div className="dashboard-empty-matches" role="status">
            <span className="dashboard-empty-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z" />
                <path d="m19 14 .7 2.3L22 17l-2.3.7L19 20l-.7-2.3L16 17l2.3-.7L19 14Z" />
              </svg>
            </span>
            <div className="dashboard-empty-copy">
              <p className="dashboard-empty-title">Automated matching is not active yet</p>
              <p className="dashboard-empty-description">
                Browse current listings to search for a possible match.
              </p>
            </div>
            <div className="dashboard-match-actions">
              <Link to="/lost-items">Browse lost items</Link>
              <Link to="/found-items">Browse found items</Link>
            </div>
          </div>
        </section>
      </div>

      <aside className="dashboard-secondary-column" aria-label="Updates and help">
        <section
          className="dashboard-panel dashboard-updates"
          aria-labelledby="dashboard-updates-title"
        >
          <h2 id="dashboard-updates-title">
            <span className="dashboard-panel-icon dashboard-updates-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />
              </svg>
            </span>
            Updates
          </h2>
          {isLoading && !summary ? (
            <div className="dashboard-updates-empty" role="status">
              <strong>Loading claim activity...</strong>
            </div>
          ) : loadError && !summary ? (
            <div className="dashboard-updates-empty" role="status">
              <strong>Claim activity is unavailable</strong>
              <p>Retry to load your latest claim updates.</p>
            </div>
          ) : recentActivity.length > 0 ? (
            <div className="dashboard-update-list" aria-label="Recent claim activity">
              {recentActivity.map((activity) => (
                <Link
                  className="dashboard-update-item"
                  key={activity.claimId}
                  to="/my-claims"
                >
                  <span
                    className={`dashboard-update-dot is-${activity.status}`}
                    aria-hidden="true"
                  />
                  <span className="dashboard-update-copy">
                    <strong>{activity.item?.title || 'Your item claim'}</strong>
                    <small>
                      {claimActivityLabels[activity.status] || 'Claim updated'} ·{' '}
                      {formatClaimDate(activity.updatedAt)}
                    </small>
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </Link>
              ))}
            </div>
          ) : (
            <div className="dashboard-updates-empty">
              <span className="dashboard-panel-icon dashboard-sparkle-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z" />
                  <path d="m19 14 .7 2.3L22 17l-2.3.7L19 20l-.7-2.3L16 17l2.3-.7L19 14Z" />
                </svg>
              </span>
              <strong>No claim activity yet</strong>
              <p>Your claim updates will appear here.</p>
            </div>
          )}
          <Link className="dashboard-view-updates" to="/my-claims">
            VIEW MY CLAIMS
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Link>
        </section>

        <Link className="dashboard-panel dashboard-messages" to="/messages">
          <span className="dashboard-panel-icon dashboard-message-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m4 7 8 6 8-6" />
            </svg>
          </span>
          <span className="dashboard-message-copy">
            <strong>Support notes</strong>
            <small>Notes stay on this device and are not sent to staff</small>
          </span>
        </Link>

        <section className="dashboard-panel dashboard-security" aria-labelledby="dashboard-security-title">
          <h2 id="dashboard-security-title">Security Help</h2>
          <p>Visit the main security office or contact support for advanced claim inquiries.</p>
          <a href="mailto:info@iba-suk.edu.pk">OPEN SUPPORT DESK</a>
        </section>
      </aside>
      </div>
    </main>
  )
}

export default UserDashboardPage
