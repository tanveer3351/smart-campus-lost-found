import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import {
  getAdminRouteDecision,
  getAuthenticationRouteDecision,
  getSafeReturnTo,
  getSafeReturnState,
  USER_DASHBOARD_PATH,
} from './routeGuardUtils.js'

function RouteGuardState({ heading, message, role = 'status', children }) {
  return (
    <main className="route-guard-state">
      <h1>{heading}</h1>
      <p role={role}>{message}</p>
      {children}
    </main>
  )
}

export function RequireAuthenticatedUser() {
  const auth = useAuth()
  const location = useLocation()
  const decision = getAuthenticationRouteDecision(auth)

  if (decision === 'loading') {
    return (
      <RouteGuardState
        heading="Checking your session"
        message="Please wait while we restore your sign-in."
      />
    )
  }
  if (decision === 'login') {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return <Outlet />
}

export function RequireAdministrator() {
  const auth = useAuth()
  const location = useLocation()
  const decision = getAdminRouteDecision(auth)

  if (decision === 'loading-auth') {
    return (
      <RouteGuardState
        heading="Checking your session"
        message="Please wait while we restore your sign-in."
      />
    )
  }
  if (decision === 'login') {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  if (decision === 'loading-profile') {
    return (
      <RouteGuardState
        heading="Checking administrator access"
        message="Please wait while we verify your account profile."
      />
    )
  }
  if (decision === 'profile-unavailable') {
    return (
      <RouteGuardState
        heading="Administrator access unavailable"
        message="We couldn't verify your account profile. Please try again."
        role="alert"
      >
        <button type="button" onClick={() => void auth.refreshProfile()}>
          Retry profile check
        </button>
        {' '}
        <Link to={USER_DASHBOARD_PATH}>Go to user dashboard</Link>
      </RouteGuardState>
    )
  }
  if (decision === 'denied') {
    return (
      <RouteGuardState
        heading="Access denied"
        message="Your account does not have administrator access."
        role="alert"
      >
        <Link to={USER_DASHBOARD_PATH}>Go to user dashboard</Link>
      </RouteGuardState>
    )
  }
  return <Outlet />
}

export function RedirectAuthenticatedUser() {
  const auth = useAuth()
  const location = useLocation()

  if (auth.status === 'loading') {
    return (
      <RouteGuardState
        heading="Checking your session"
        message="Please wait while we restore your sign-in."
      />
    )
  }
  if (auth.authenticated) {
    const returnTo = location.state?.from
    return (
      <Navigate
        to={getSafeReturnTo(returnTo, '/')}
        state={getSafeReturnState(returnTo)}
        replace
      />
    )
  }
  return <Outlet />
}
