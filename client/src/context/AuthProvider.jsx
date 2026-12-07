import { useEffect, useMemo, useSyncExternalStore } from 'react'
import {
  supabaseClient,
  supabaseConfigurationError,
} from '../config/supabase.js'
import AuthContext from './authContext.js'
import { getCurrentUser } from '../services/api/authService.js'
import { createAuthController } from '../services/auth/authController.js'
import { createSupabaseAuthService } from '../services/auth/supabaseAuthService.js'
import { createProfileService } from '../services/profile/profileService.js'
import { setAccessTokenProvider } from '../services/api/tokenProvider.js'
import authRedirects from '../config/authRedirects.js'

function AuthProvider({ children }) {
  const authService = useMemo(() => {
    if (!supabaseClient) {
      return null
    }

    return createSupabaseAuthService(supabaseClient, authRedirects)
  }, [])

  const profileService = useMemo(
    () => (supabaseClient ? createProfileService(supabaseClient) : null),
    [],
  )

  const controller = useMemo(
    () =>
      createAuthController({
        authService,
        fetchCurrentUser: getCurrentUser,
        profileService,
        setAccessTokenProvider,
        configurationError: supabaseConfigurationError,
      }),
    [authService, profileService],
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
      requestPasswordReset: controller.requestPasswordReset,
      refreshProfile: controller.refreshProfile,
      updateProfile: controller.updateProfile,
      resendVerificationEmail: controller.resendVerificationEmail,
      updatePassword: controller.updatePassword,
    }),
    [controller, state],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
