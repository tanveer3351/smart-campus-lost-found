import { AuthOperationError, toAuthOperationError } from './authErrors.js'

const PROFILE_LOAD_ERROR =
  'Unable to load your profile right now. You can try again shortly.'
const SESSION_RESTORE_ERROR =
  'Unable to restore your saved session. Please sign in again.'

function getPublicUser(user) {
  if (!user || typeof user.id !== 'string') {
    return null
  }

  return {
    id: user.id,
    email: typeof user.email === 'string' ? user.email : null,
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
  setAccessTokenProvider,
  configurationError,
}) {
  let session = null
  let active = false
  let authEventVersion = 0
  let profileRequestVersion = 0
  let profileAbortController = null
  let profileRefreshTimer = null
  let subscription = null
  let state = {
    user: null,
    profile: null,
    loading: true,
    profileLoading: false,
    error: null,
  }
  const listeners = new Set()

  function publish(patch) {
    state = { ...state, ...patch }
    for (const listener of listeners) {
      listener()
    }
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

      const profile = result?.profile ?? null
      publish({
        user: verifiedUser,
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
      if (result.session) {
        applySession(result.session)
      }
      return {
        requiresEmailConfirmation: result.requiresEmailConfirmation,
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

  function stop() {
    active = false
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
      setAccessTokenProvider(null)
      publish({ loading: false })
      return stop
    }

    setAccessTokenProvider(() => session?.access_token ?? null)
    try {
      subscription = authService.subscribeToAuthChanges((_event, nextSession) => {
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
    refreshProfile,
    register,
    start,
    subscribe,
  }
}
