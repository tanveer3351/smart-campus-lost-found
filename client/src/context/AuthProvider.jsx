import { useEffect, useMemo, useSyncExternalStore } from 'react'
import {
  supabaseClient,
  supabaseConfigurationError,
} from '../config/supabase.js'
import AuthContext from './authContext.js'
import { getCurrentUser } from '../services/api/authService.js'
import { createAuthController } from '../services/auth/authController.js'
import { createSupabaseAuthService } from '../services/auth/supabaseAuthService.js'
import { setAccessTokenProvider } from '../services/api/tokenProvider.js'

function AuthProvider({ children }) {
  const authService = useMemo(() => {
    if (!supabaseClient) {
      return null
    }

    return createSupabaseAuthService(supabaseClient, {
      redirectTo:
        typeof window === 'undefined' ? undefined : window.location.origin,
    })
  }, [])

  const controller = useMemo(
    () =>
      createAuthController({
        authService,
        fetchCurrentUser: getCurrentUser,
        setAccessTokenProvider,
        configurationError: supabaseConfigurationError,
      }),
    [authService],
  )

  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  )

  useEffect(() => controller.start(), [controller])

  const value = useMemo(
    () => ({
      ...state,
      authenticated: Boolean(state.user),
      status: state.loading
        ? 'loading'
        : state.user
          ? 'authenticated'
          : 'unauthenticated',
      login: controller.login,
      register: controller.register,
      logout: controller.logout,
      refreshProfile: controller.refreshProfile,
    }),
    [controller, state],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
