import { isValidAuthEmail } from '../../utils/authValidation.js'
import { AuthOperationError, toAuthOperationError } from './authErrors.js'

function requireSupabaseClient(client) {
  if (!client?.auth) {
    throw new AuthOperationError(
      'Supabase authentication is not configured. Check the client environment settings.',
      'AUTH_NOT_CONFIGURED',
    )
  }
}

function requireEmail(email) {
  if (!isValidAuthEmail(email)) {
    throw new AuthOperationError('Enter a valid email address.', 'INVALID_EMAIL')
  }
  return email.trim()
}

function requireRedirect(redirectUrl, message, code) {
  if (!redirectUrl) {
    throw new AuthOperationError(message, code)
  }
  return redirectUrl
}

function canResendVerificationForSignup(user, email) {
  const isExplicitlyUnverified =
    user?.email_confirmed_at === null || user?.confirmed_at === null
  return Boolean(
    !user?.email_confirmed_at &&
      isExplicitlyUnverified &&
      typeof user.id === 'string' &&
      user.id.length > 0 &&
      user.email?.toLowerCase() === email.toLowerCase() &&
      Array.isArray(user.identities) &&
      user.identities.length > 0,
  )
}

export function createSupabaseAuthService(
  client,
  {
    emailRedirectTo,
    emailRedirectError,
    passwordResetRedirectTo,
    passwordResetRedirectError,
  } = {},
) {
  async function login({ email, password }) {
    requireSupabaseClient(client)

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        throw toAuthOperationError(error, 'login')
      }
      if (!data?.session) {
        throw new AuthOperationError(
          'Sign-in did not establish an authenticated session. Please try again.',
          'AUTH_SESSION_MISSING',
        )
      }

      return {
        session: data.session,
        user: data.user ?? null,
      }
    } catch (error) {
      throw toAuthOperationError(error, 'login')
    }
  }

  async function register({
    email,
    password,
    fullName,
    studentId,
    faculty,
    phone,
  }) {
    requireSupabaseClient(client)
    const verificationRedirect = requireRedirect(
      emailRedirectTo,
      emailRedirectError ||
        'Email verification redirect is not configured. Please contact support.',
      'AUTH_REDIRECT_NOT_CONFIGURED',
    )

    const userMetadata = {
      full_name: fullName.trim(),
      student_id: studentId.trim(),
      faculty: faculty.trim(),
    }
    if (phone?.trim()) {
      userMetadata.phone = phone.trim()
    }

    try {
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: userMetadata,
          emailRedirectTo: verificationRedirect,
        },
      })

      if (error) {
        throw toAuthOperationError(error, 'register')
      }

      return {
        session: data?.session ?? null,
        user: data?.user ?? null,
        requiresEmailConfirmation: !data?.session,
        canResendVerification:
          !data?.session && canResendVerificationForSignup(data?.user, email.trim()),
      }
    } catch (error) {
      throw toAuthOperationError(error, 'register')
    }
  }

  async function resendVerificationEmail(email) {
    requireSupabaseClient(client)
    const normalizedEmail = requireEmail(email)
    const verificationRedirect = requireRedirect(
      emailRedirectTo,
      emailRedirectError ||
        'Email verification redirect is not configured. Please contact support.',
      'AUTH_REDIRECT_NOT_CONFIGURED',
    )

    try {
      const { error } = await client.auth.resend({
        type: 'signup',
        email: normalizedEmail,
        options: { emailRedirectTo: verificationRedirect },
      })
      if (error) {
        throw toAuthOperationError(error, 'resend-verification')
      }
    } catch (error) {
      throw toAuthOperationError(error, 'resend-verification')
    }
  }

  async function requestPasswordReset(email) {
    requireSupabaseClient(client)
    const normalizedEmail = requireEmail(email)
    const redirectTo = requireRedirect(
      passwordResetRedirectTo,
      passwordResetRedirectError ||
        'Password recovery redirect is not configured. Please contact support.',
      'AUTH_REDIRECT_NOT_CONFIGURED',
    )

    try {
      const { error } = await client.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo,
      })
      if (error) {
        throw toAuthOperationError(error, 'password-recovery')
      }
    } catch (error) {
      throw toAuthOperationError(error, 'password-recovery')
    }
  }

  async function updatePassword(password) {
    requireSupabaseClient(client)
    try {
      const { data, error } = await client.auth.updateUser({ password })
      if (error) {
        throw toAuthOperationError(error, 'password-update')
      }
      return data?.user ?? null
    } catch (error) {
      throw toAuthOperationError(error, 'password-update')
    }
  }

  async function isPasswordRecoverySession(session) {
    requireSupabaseClient(client)
    if (typeof session?.access_token !== 'string' || typeof session?.user?.id !== 'string') {
      return false
    }
    if (typeof client.auth.getClaims !== 'function') {
      throw new AuthOperationError(
        "We couldn't verify this password reset link. Request a new reset email.",
        'PASSWORD_RECOVERY_VERIFICATION_FAILED',
      )
    }

    try {
      const { data, error } = await client.auth.getClaims(session.access_token)
      const claims = data?.claims
      if (error) {
        throw new AuthOperationError(
          "We couldn't verify this password reset link. Request a new reset email.",
          'PASSWORD_RECOVERY_VERIFICATION_FAILED',
        )
      }

      return Boolean(
        claims?.sub === session.user.id &&
          typeof claims.exp === 'number' &&
          claims.exp > Math.floor(Date.now() / 1000) &&
          Array.isArray(claims.amr) &&
          claims.amr.some((method) => method?.method === 'recovery'),
      )
    } catch (error) {
      if (error instanceof AuthOperationError) {
        throw error
      }
      throw new AuthOperationError(
        "We couldn't verify this password reset link. Request a new reset email.",
        'PASSWORD_RECOVERY_VERIFICATION_FAILED',
      )
    }
  }

  async function logout() {
    requireSupabaseClient(client)

    try {
      const { error } = await client.auth.signOut()
      if (error) {
        throw toAuthOperationError(error, 'logout')
      }
    } catch (error) {
      throw toAuthOperationError(error, 'logout')
    }
  }

  async function logoutLocal() {
    requireSupabaseClient(client)

    try {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) {
        throw toAuthOperationError(error, 'logout')
      }
    } catch (error) {
      throw toAuthOperationError(error, 'logout')
    }
  }

  async function getSession() {
    requireSupabaseClient(client)

    try {
      const { data, error } = await client.auth.getSession()
      if (error) {
        throw toAuthOperationError(error, 'restore')
      }
      return data?.session ?? null
    } catch (error) {
      throw toAuthOperationError(error, 'restore')
    }
  }

  function subscribeToAuthChanges(callback) {
    requireSupabaseClient(client)
    const { data } = client.auth.onAuthStateChange(callback)
    return data.subscription
  }

  return {
    getSession,
    isPasswordRecoverySession,
    login,
    logout,
    logoutLocal,
    register,
    resendVerificationEmail,
    requestPasswordReset,
    subscribeToAuthChanges,
    updatePassword,
  }
}
