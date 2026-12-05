import { AuthOperationError, toAuthOperationError } from './authErrors.js'
import { ProfileServiceError } from '../profile/profileService.js'

const PROFILE_LOAD_ERROR =
  'Unable to load your profile right now. You can try again shortly.'
const SESSION_RESTORE_ERROR =
  'Unable to restore your saved session. Please sign in again.'

function getPublicUser(user) {
  if (!user || typeof user.id !== 'string') {
    return null
  }

  const emailVerified =
    typeof user.email_confirmed_at === 'string' &&
    user.email_confirmed_at.trim().length > 0
      ? true
      : user.email_confirmed_at === null
        ? false
        : null

  return {
    id: user.id,
    email: typeof user.email === 'string' ? user.email : null,
    emailVerified,
  }
}

function getProfileErrorMessage(error) {
  if (error?.code === 'UNAUTHENTICATED' || error?.status === 401) {
    return 'Your session has expired. Please sign in again.'
  }
  if (error?.status === 404) {
    return 'Your account profile was not found.'
  }
  return PROFILE_LOAD_ERROR
}

export function createAuthController({
  authService,
  fetchCurrentUser,
  profileService,
  setAccessTokenProvider,
  configurationError,
}) {
  let session = null
  let active = false
  let authEventVersion = 0
  let recoveryCheckVersion = 0
  let profileRequestVersion = 0
  let profileAbortController = null
  let profileRefreshTimer = null
  let subscription = null
  let isPasswordUpdateInProgress = false
  let state = {
    user: null,
    profile: null,
    loading: true,
    profileLoading: false,
    error: null,
    isPasswordRecovery: false,
    isPasswordRecoveryChecking: false,
    isPasswordRecoveryVerificationError: false,
  }
  const listeners = new Set()

  function publish(patch) {
    state = { ...state, ...patch }
    for (const listener of listeners) {
      listener()
    }
  }

  function clearPasswordRecoveryState() {
    recoveryCheckVersion += 1
    publish({
      isPasswordRecovery: false,
      isPasswordRecoveryChecking: false,
      isPasswordRecoveryVerificationError: false,
    })
  }

  function verifyPasswordRecoverySession(nextSession) {
    const checkVersion = ++recoveryCheckVersion
    const userId = nextSession?.user?.id
    const accessToken = nextSession?.access_token

    if (!userId || !accessToken) {
      publish({
        isPasswordRecovery: false,
        isPasswordRecoveryChecking: false,
        isPasswordRecoveryVerificationError: false,
      })
      return
    }

    publish({
      isPasswordRecovery: false,
      isPasswordRecoveryChecking: true,
      isPasswordRecoveryVerificationError: false,
    })

    Promise.resolve()
      .then(() => authService.isPasswordRecoverySession(nextSession))
      .then((isRecoverySession) => {
        if (
          !active ||
          checkVersion !== recoveryCheckVersion ||
          session?.user?.id !== userId ||
          session?.access_token !== accessToken
        ) {
          return
        }

        publish({
          isPasswordRecovery: isRecoverySession === true,
          isPasswordRecoveryChecking: false,
          isPasswordRecoveryVerificationError: false,
        })
      })
      .catch(() => {
        if (
          active &&
          checkVersion === recoveryCheckVersion &&
          session?.user?.id === userId &&
          session?.access_token === accessToken
        ) {
          publish({
            isPasswordRecovery: false,
            isPasswordRecoveryChecking: false,
            isPasswordRecoveryVerificationError: true,
          })
        }
      })
  }

  function getSnapshot() {
    return state
  }

  function subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  function cancelProfileRequest() {
    profileRequestVersion += 1
    profileAbortController?.abort()
    profileAbortController = null
  }

  async function refreshProfile() {
    if (!session) {
      publish({ profile: null, profileLoading: false, error: null })
      return null
    }

    profileAbortController?.abort()
    const abortController = new AbortController()
    profileAbortController = abortController
    const requestVersion = ++profileRequestVersion
    const userId = session.user.id
    publish({ profileLoading: true, error: null })

    try {
      const result = await fetchCurrentUser({ signal: abortController.signal })
      if (
        !active ||
        abortController.signal.aborted ||
        requestVersion !== profileRequestVersion ||
        session?.user?.id !== userId
      ) {
        return null
      }

      const verifiedUser = getPublicUser(result?.user)
      if (!verifiedUser || verifiedUser.id !== userId) {
        throw new Error('Authenticated profile response did not match the session.')
      }
      const sessionUser = getPublicUser(session.user)

      const profile = result?.profile ?? null
      publish({
        user: {
          ...verifiedUser,
          emailVerified: sessionUser?.emailVerified ?? verifiedUser.emailVerified,
        },
        profile,
        profileLoading: false,
        error: null,
      })
      return profile
    } catch (error) {
      if (
        active &&
        !abortController.signal.aborted &&
        requestVersion === profileRequestVersion &&
        session?.user?.id === userId
      ) {
        publish({
          profileLoading: false,
          error: getProfileErrorMessage(error),
        })
      }
      return null
    }
  }

  function scheduleProfileRefresh(userId) {
    if (profileRefreshTimer !== null) {
      clearTimeout(profileRefreshTimer)
    }
    profileRefreshTimer = setTimeout(() => {
      profileRefreshTimer = null
      if (active && session?.user?.id === userId) {
        void refreshProfile()
      }
    }, 0)
  }

  function applySession(nextSession) {
    authEventVersion += 1
    const previousSession = session
    const previousUserId = previousSession?.user?.id ?? null
    const nextUserId = nextSession?.user?.id ?? null
    const sameUser = previousUserId !== null && previousUserId === nextUserId
    const sameSession =
      previousSession?.access_token === nextSession?.access_token &&
      previousUserId === nextUserId

    session = nextSession ?? null

    if (sameSession) {
      if (state.loading) {
        publish({ loading: false })
      }
      return
    }

    if (!session) {
      clearPasswordRecoveryState()
      cancelProfileRequest()
      if (profileRefreshTimer !== null) {
        clearTimeout(profileRefreshTimer)
        profileRefreshTimer = null
      }
      publish({
        user: null,
        profile: null,
        loading: false,
        profileLoading: false,
        error: null,
        isPasswordRecovery: false,
        isPasswordRecoveryChecking: false,
        isPasswordRecoveryVerificationError: false,
      })
      return
    }

    if (!sameUser) {
      cancelProfileRequest()
    }

    const keepProfile = sameUser && state.profile !== null
    const shouldRestartProfileLoad =
      sameUser &&
      state.profileLoading &&
      previousSession?.access_token !== session.access_token
    if (shouldRestartProfileLoad) {
      cancelProfileRequest()
    }

    publish({
      user: getPublicUser(session.user),
      profile: keepProfile ? state.profile : null,
      loading: false,
      profileLoading: keepProfile ? state.profileLoading : true,
      error: null,
    })

    if (
      !sameUser ||
      shouldRestartProfileLoad ||
      (!state.profile && !state.profileLoading)
    ) {
      scheduleProfileRefresh(nextUserId)
    }
  }

  function ensureAuthIsConfigured() {
    if (!authService) {
      throw new AuthOperationError(
        configurationError ||
          'Supabase authentication is not configured. Check the client environment settings.',
        'AUTH_NOT_CONFIGURED',
      )
    }
  }

  async function login(credentials) {
    ensureAuthIsConfigured()
    try {
      const result = await authService.login(credentials)
      clearPasswordRecoveryState()
      if (result.session) {
        applySession(result.session)
      }
      return { user: getPublicUser(result.user) }
    } catch (error) {
      throw toAuthOperationError(error, 'login')
    }
  }

  async function register(details) {
    ensureAuthIsConfigured()
    try {
      const result = await authService.register(details)
      clearPasswordRecoveryState()
      if (result.session) {
        applySession(result.session)
      }
      return {
        requiresEmailConfirmation: result.requiresEmailConfirmation,
        canResendVerification: result.canResendVerification === true,
        user: getPublicUser(result.user),
      }
    } catch (error) {
      throw toAuthOperationError(error, 'register')
    }
  }

  async function logout() {
    ensureAuthIsConfigured()
    try {
      await authService.logout()
      applySession(null)
    } catch (error) {
      throw toAuthOperationError(error, 'logout')
    }
  }

  async function updateProfile(details) {
    ensureAuthIsConfigured()
    if (!session?.access_token || !state.profile) {
      throw new AuthOperationError(
        'Your profile is unavailable. Please try again after it loads.',
        'PROFILE_UNAVAILABLE',
      )
    }
    if (!profileService?.updateCurrentProfile) {
      throw new AuthOperationError(
        'Profile updates are not configured. Please contact support.',
        'PROFILE_SERVICE_NOT_CONFIGURED',
      )
    }

    const userId = session.user.id
    try {
      const updatedFields = await profileService.updateCurrentProfile(details)
      if (session?.user?.id !== userId) {
        throw new AuthOperationError(
          'Your session changed while saving. Please sign in again.',
          'SESSION_CHANGED',
        )
      }

      const updatedProfile = {
        ...state.profile,
        fullName: updatedFields.fullName,
        studentId: updatedFields.studentId,
        faculty: updatedFields.faculty,
        phone: updatedFields.phone,
      }
      publish({ profile: updatedProfile, error: null })
      const refreshedProfile = await refreshProfile()
      return refreshedProfile ?? updatedProfile
    } catch (error) {
      if (
        error instanceof AuthOperationError ||
        error instanceof ProfileServiceError
      ) {
        throw error
      }
      throw new AuthOperationError(
        'Unable to save profile changes. Please try again.',
        'PROFILE_UPDATE_FAILED',
      )
    }
  }

  async function resendVerificationEmail(email) {
    ensureAuthIsConfigured()
    try {
      await authService.resendVerificationEmail(email)
    } catch (error) {
      throw toAuthOperationError(error, 'resend-verification')
    }
  }

  async function requestPasswordReset(email) {
    ensureAuthIsConfigured()
    try {
      await authService.requestPasswordReset(email)
    } catch (error) {
      throw toAuthOperationError(error, 'password-recovery')
    }
  }

  async function updatePassword(password) {
    ensureAuthIsConfigured()
    if (
      isPasswordUpdateInProgress ||
      !session?.access_token ||
      !state.isPasswordRecovery
    ) {
      throw new AuthOperationError(
        'This password reset link is invalid or has expired. Request a new reset email.',
        'PASSWORD_RECOVERY_REQUIRED',
      )
    }

    const recoveryUserId = session.user.id
    isPasswordUpdateInProgress = true
    try {
      const user = await authService.updatePassword(password)
      if (session?.user?.id !== recoveryUserId) {
        clearPasswordRecoveryState()
        throw new AuthOperationError(
          'Your recovery session changed while updating. Please sign in to continue.',
          'SESSION_CHANGED',
        )
      }

      clearPasswordRecoveryState()

      let logoutWarning = null
      try {
        await authService.logoutLocal()
      } catch {
        logoutWarning =
          'Your password was updated, but this device could not confirm sign-out. Close this page before signing in again.'
      }

      applySession(null)
      return { user: getPublicUser(user), logoutWarning }
    } catch (error) {
      const authError = toAuthOperationError(error, 'password-update')
      if (authError.code === 'PASSWORD_RECOVERY_EXPIRED') {
        clearPasswordRecoveryState()
      }
      throw authError
    } finally {
      isPasswordUpdateInProgress = false
    }
  }

  function stop() {
    active = false
    recoveryCheckVersion += 1
    state = {
      ...state,
      isPasswordRecovery: false,
      isPasswordRecoveryChecking: false,
      isPasswordRecoveryVerificationError: false,
    }
    cancelProfileRequest()
    if (profileRefreshTimer !== null) {
      clearTimeout(profileRefreshTimer)
      profileRefreshTimer = null
    }
    subscription?.unsubscribe()
    subscription = null
    setAccessTokenProvider(null)
  }

  function start() {
    active = true

    if (!authService) {
      clearPasswordRecoveryState()
      setAccessTokenProvider(null)
      publish({ loading: false })
      return stop
    }

    setAccessTokenProvider(() => session?.access_token ?? null)
    try {
      subscription = authService.subscribeToAuthChanges((event, nextSession) => {
        if (event === 'PASSWORD_RECOVERY' || event === 'INITIAL_SESSION') {
          verifyPasswordRecoverySession(nextSession)
        } else if (
          event === 'TOKEN_REFRESHED' &&
          (state.isPasswordRecovery || state.isPasswordRecoveryChecking) &&
          session?.user?.id === nextSession?.user?.id
        ) {
          verifyPasswordRecoverySession(nextSession)
        } else {
          clearPasswordRecoveryState()
        }
        applySession(nextSession)
      })
    } catch {
      publish({ loading: false, error: SESSION_RESTORE_ERROR })
      return stop
    }

    const versionAtRestoreStart = authEventVersion
    Promise.resolve()
      .then(() => authService.getSession())
      .then((restoredSession) => {
        if (active && authEventVersion === versionAtRestoreStart) {
          verifyPasswordRecoverySession(restoredSession)
          applySession(restoredSession)
        }
      })
      .catch(() => {
        if (active && authEventVersion === versionAtRestoreStart) {
          publish({ loading: false, error: SESSION_RESTORE_ERROR })
        }
      })

    return stop
  }

  return {
    getSnapshot,
    login,
    logout,
    requestPasswordReset,
    refreshProfile,
    register,
    resendVerificationEmail,
    start,
    subscribe,
    updateProfile,
    updatePassword,
  }
}
