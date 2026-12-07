import { getDashboardPathForRole } from '../routes/routeGuardUtils.js'

function getInitials(name, email) {
  const nameParts =
    typeof name === 'string' ? name.trim().split(/\s+/).filter(Boolean) : []
  if (nameParts.length > 1) {
    return `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
  }
  if (nameParts.length === 1) {
    return nameParts[0][0].toUpperCase()
  }
  if (typeof email === 'string' && email.trim()) {
    return email.trim()[0].toUpperCase()
  }
  return 'U'
}

export function getDashboardAccessPresentation({
  authenticated = false,
  authLoading = false,
  profileLoading = false,
  profile,
  error = null,
} = {}) {
  const dashboardPath = authenticated
    ? getDashboardPathForRole(profile?.role)
    : null

  if (dashboardPath && !error) {
    return { status: 'ready', dashboardPath }
  }
  if (error) {
    return {
      status: 'error',
      message: 'We could not verify your account access.',
    }
  }
  if (authLoading || profileLoading) {
    return { status: 'loading', message: 'Verifying account access...' }
  }
  return {
    status: 'error',
    message: 'We could not verify your account access.',
  }
}

export function getDashboardProfilePresentation({
  user,
  profile,
  authLoading = false,
  profileLoading = false,
  error = null,
} = {}) {
  const email =
    typeof user?.email === 'string' && user.email.trim()
      ? user.email.trim()
      : 'Email unavailable'
  const fullName =
    typeof profile?.fullName === 'string' ? profile.fullName.trim() : ''
  const studentId =
    typeof profile?.studentId === 'string' ? profile.studentId.trim() : ''
  const faculty =
    typeof profile?.faculty === 'string' ? profile.faculty.trim() : ''

  let detail = 'Profile information unavailable'
  if (authLoading) {
    detail = 'Restoring session...'
  } else if (profileLoading && !profile) {
    detail = 'Loading profile...'
  } else if (error) {
    detail = 'Profile unavailable'
  } else if (studentId) {
    detail = `ID: ${studentId}`
  } else if (faculty) {
    detail = `Faculty: ${faculty}`
  }

  return {
    detail,
    email,
    initials: getInitials(fullName, user?.email),
    isLoading: authLoading || (profileLoading && !profile),
    name: authLoading
      ? 'Loading account...'
      : fullName || (profileLoading ? 'Loading profile...' : email),
  }
}
