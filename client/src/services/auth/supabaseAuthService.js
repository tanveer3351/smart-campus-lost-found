import { AuthOperationError, toAuthOperationError } from './authErrors.js'

function requireSupabaseClient(client) {
  if (!client?.auth) {
    throw new AuthOperationError(
      'Supabase authentication is not configured. Check the client environment settings.',
      'AUTH_NOT_CONFIGURED',
    )
  }
}

export function createSupabaseAuthService(client, { redirectTo } = {}) {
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
        session: data?.session ?? null,
        user: data?.user ?? null,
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
          ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
        },
      })

      if (error) {
        throw toAuthOperationError(error, 'register')
      }

      return {
        session: data?.session ?? null,
        user: data?.user ?? null,
        requiresEmailConfirmation: !data?.session,
      }
    } catch (error) {
      throw toAuthOperationError(error, 'register')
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
    login,
    logout,
    register,
    subscribeToAuthChanges,
  }
}
