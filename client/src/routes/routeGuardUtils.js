export const USER_DASHBOARD_PATH = '/user-dashboard'
export const ADMIN_DASHBOARD_PATH = '/admin-dashboard'

const INTERNAL_ORIGIN = 'https://smart-campus.invalid'

export function getDashboardPathForRole(role) {
  if (role === 'admin') {
    return ADMIN_DASHBOARD_PATH
  }
  if (role === 'user') {
    return USER_DASHBOARD_PATH
  }
  return null
}

export function getSafeReturnTo(candidate, fallback = USER_DASHBOARD_PATH) {
  let destination
  if (typeof candidate === 'string') {
    destination = candidate
  } else if (candidate && typeof candidate.pathname === 'string') {
    destination = `${candidate.pathname}${candidate.search ?? ''}${candidate.hash ?? ''}`
  } else {
    return fallback
  }

  if (
    !destination.startsWith('/') ||
    destination.startsWith('//') ||
    destination.includes('\\')
  ) {
    return fallback
  }

  try {
    const url = new URL(destination, INTERNAL_ORIGIN)
    if (url.origin !== INTERNAL_ORIGIN) {
      return fallback
    }

    let normalizedPath
    try {
      normalizedPath = decodeURIComponent(url.pathname)
        .replace(/\/+$/, '')
        .toLowerCase()
    } catch {
      return fallback
    }
    if (normalizedPath === '/login' || normalizedPath === '/register') {
      return fallback
    }

    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}

export function getSafeReturnState(candidate) {
  return candidate && typeof candidate === 'object'
    ? candidate.state
    : undefined
}

export function getAuthenticationRouteDecision({ status, authenticated }) {
  if (status === 'loading') {
    return 'loading'
  }
  return authenticated ? 'allow' : 'login'
}

export function getAdminRouteDecision({
  status,
  authenticated,
  profileLoading,
  profile,
  error,
}) {
  if (status === 'loading') {
    return 'loading-auth'
  }
  if (!authenticated) {
    return 'login'
  }
  if (profileLoading) {
    return 'loading-profile'
  }
  if (error || !profile || typeof profile.role !== 'string') {
    return 'profile-unavailable'
  }
  return profile.role === 'admin' ? 'allow' : 'denied'
}
