import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createConfiguredSupabaseClient,
  resolveSupabaseConfig,
} from '../src/config/supabase.js'
import { createApiClient } from '../src/services/api/apiClient.js'
import { ApiError } from '../src/services/api/apiError.js'
import { createAuthApiService } from '../src/services/api/authService.js'
import { getAccessToken, setAccessTokenProvider } from '../src/services/api/tokenProvider.js'
import { createAuthController } from '../src/services/auth/authController.js'
import {
  AuthOperationError,
  toAuthOperationError,
} from '../src/services/auth/authErrors.js'
import { createSupabaseAuthService } from '../src/services/auth/supabaseAuthService.js'

function createMockSupabaseAuth({ session = null, signInResult, signUpResult } = {}) {
  const calls = []
  let currentSession = session
  let authStateListener = null
  let unsubscribed = false

  const auth = {
    async signInWithPassword(credentials) {
      calls.push({ method: 'signInWithPassword', credentials })
      return signInResult ?? {
        data: { session: currentSession, user: currentSession?.user ?? null },
        error: null,
      }
    },
    async signUp(options) {
      calls.push({ method: 'signUp', options })
      return signUpResult ?? {
        data: { session: null, user: { id: 'auth-user', email: options.email } },
        error: null,
      }
    },
    async signOut() {
      calls.push({ method: 'signOut' })
      currentSession = null
      authStateListener?.('SIGNED_OUT', null)
      return { error: null }
    },
    async getSession() {
      calls.push({ method: 'getSession' })
      return { data: { session: currentSession }, error: null }
    },
    onAuthStateChange(callback) {
      authStateListener = callback
      return {
        data: {
          subscription: {
            unsubscribe() {
              unsubscribed = true
              authStateListener = null
            },
          },
        },
      }
    },
  }

  return {
    auth: {
      ...auth,
      emit(event, nextSession) {
        currentSession = nextSession
        authStateListener?.(event, nextSession)
      },
    },
    calls,
    isUnsubscribed: () => unsubscribed,
  }
}

async function waitFor(predicate) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (predicate()) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  assert.fail('Timed out waiting for authentication state to update.')
}

test('validates public Supabase configuration and creates a persistent Auth client', () => {
  const missing = resolveSupabaseConfig({})
  assert.equal(missing.config, null)
  assert.match(missing.error, /VITE_SUPABASE_URL/)

  const publishable = resolveSupabaseConfig({
    VITE_SUPABASE_URL: 'https://project.supabase.co/',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_public_key',
  })
  assert.deepEqual(publishable.config, {
    url: 'https://project.supabase.co',
    key: 'sb_publishable_public_key',
  })
  assert.equal(publishable.error, null)

  const legacyAnonKey = resolveSupabaseConfig({
    VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
    VITE_SUPABASE_ANON_KEY: 'legacy-public-key',
  })
  assert.equal(legacyAnonKey.config.key, 'legacy-public-key')

  const invalidUrl = resolveSupabaseConfig({
    VITE_SUPABASE_URL: 'http://remote-project.example',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'public-key',
  })
  assert.equal(invalidUrl.config, null)
  assert.doesNotMatch(invalidUrl.error, /remote-project/)

  let clientArguments
  const client = createConfiguredSupabaseClient(
    publishable.config,
    (...args) => {
      clientArguments = args
      return { configured: true }
    },
  )
  assert.deepEqual(client, { configured: true })
  assert.equal(clientArguments[0], 'https://project.supabase.co')
  assert.equal(clientArguments[1], 'sb_publishable_public_key')
  assert.deepEqual(clientArguments[2].auth, {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  })
  assert.equal(createConfiguredSupabaseClient(null), null)
})

test('signs in with email/password and sanitizes invalid-credential errors', async () => {
  const session = {
    access_token: 'login-token',
    user: { id: 'login-user', email: 'user@example.test' },
  }
  const mock = createMockSupabaseAuth({
    signInResult: {
      data: { session, user: session.user },
      error: null,
    },
  })
  const service = createSupabaseAuthService(mock)
  const result = await service.login({ email: '  user@example.test ', password: 'secret' })

  assert.equal(result.session, session)
  assert.deepEqual(mock.calls[0], {
    method: 'signInWithPassword',
    credentials: { email: 'user@example.test', password: 'secret' },
  })

  const invalidCredentials = createMockSupabaseAuth({
    signInResult: {
      data: { session: null, user: null },
      error: {
        code: 'invalid_credentials',
        status: 400,
        message: 'SECRET provider detail',
      },
    },
  })
  await assert.rejects(
    createSupabaseAuthService(invalidCredentials).login({
      email: 'user@example.test',
      password: 'wrong',
    }),
    (error) => {
      assert.ok(error instanceof AuthOperationError)
      assert.equal(error.code, 'INVALID_CREDENTIALS')
      assert.equal(error.message, 'The email or password is incorrect.')
      assert.equal(error.message.includes('SECRET'), false)
      return true
    },
  )
})

test('registers user metadata through Auth, handles email confirmation, and signs out', async () => {
  const mock = createMockSupabaseAuth()
  const service = createSupabaseAuthService(mock, {
    redirectTo: 'http://localhost:5173',
  })
  const registration = await service.register({
    email: 'new@example.test',
    password: 'a-strong-password',
    fullName: 'Campus User',
    studentId: 'IT23844292',
    faculty: 'cs',
    phone: ' 0712345678 ',
  })

  assert.equal(registration.requiresEmailConfirmation, true)
  assert.equal(mock.calls[0].method, 'signUp')
  assert.deepEqual(mock.calls[0].options, {
    email: 'new@example.test',
    password: 'a-strong-password',
    options: {
      data: {
        full_name: 'Campus User',
        student_id: 'IT23844292',
        faculty: 'cs',
        phone: '0712345678',
      },
      emailRedirectTo: 'http://localhost:5173',
    },
  })
  assert.equal(
    Object.hasOwn(mock.calls[0].options.options.data, 'role'),
    false,
  )

  await service.logout()
  assert.equal(mock.calls.at(-1).method, 'signOut')
})

test('maps provider failures to safe user-facing messages', () => {
  const error = toAuthOperationError(
    { code: 'user_already_exists', message: 'SECRET provider details' },
    'register',
  )
  assert.equal(error.code, 'ACCOUNT_EXISTS')
  assert.equal(error.message, 'An account with this email already exists.')
  assert.equal(error.message.includes('SECRET'), false)
})

test('restores sessions, loads /auth/me profile, tracks token changes, and clears on logout', async () => {
  const session = {
    access_token: 'restored-access-token',
    user: {
      id: 'user-123',
      email: 'user@example.test',
      user_metadata: { role: 'admin' },
    },
  }
  const mock = createMockSupabaseAuth({ session })
  const authService = createSupabaseAuthService(mock)
  const profileRequests = []
  const controller = createAuthController({
    authService,
    fetchCurrentUser: async ({ signal }) => {
      profileRequests.push(signal)
      return {
        user: { id: 'user-123', email: 'user@example.test' },
        profile: { fullName: 'Campus User', role: 'user' },
      }
    },
    setAccessTokenProvider,
  })

  const stop = controller.start()
  try {
    await waitFor(() => controller.getSnapshot().profile !== null)
    assert.equal(controller.getSnapshot().loading, false)
    assert.deepEqual(controller.getSnapshot().user, {
      id: 'user-123',
      email: 'user@example.test',
    })
    assert.deepEqual(controller.getSnapshot().profile, {
      fullName: 'Campus User',
      role: 'user',
    })
    assert.equal(await getAccessToken(), 'restored-access-token')
    assert.equal(profileRequests.length, 1)

    let authorizationHeader
    const apiClient = createApiClient({
      baseUrl: 'http://localhost:3000/api/v1',
      fetchImpl: async (url, init) => {
        assert.equal(new URL(url).pathname, '/api/v1/auth/me')
        authorizationHeader = init.headers.get('Authorization')
        return new Response(
          JSON.stringify({
            success: true,
            message: 'Authenticated profile.',
            data: {
              user: { id: 'user-123', email: 'user@example.test' },
              profile: { fullName: 'Campus User', role: 'user' },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      },
    })
    const apiResponse = await apiClient.get('auth/me', { auth: true })
    assert.equal(authorizationHeader, 'Bearer restored-access-token')
    assert.equal(apiResponse.profile.role, 'user')

    mock.auth.emit('TOKEN_REFRESHED', {
      ...session,
      access_token: 'refreshed-access-token',
    })
    assert.equal(await getAccessToken(), 'refreshed-access-token')
    assert.equal(profileRequests.length, 1)

    await controller.logout()
    assert.equal(controller.getSnapshot().user, null)
    assert.equal(controller.getSnapshot().profile, null)
    assert.equal(await getAccessToken(), null)
  } finally {
    stop()
    assert.equal(mock.isUnsubscribed(), true)
    setAccessTokenProvider(null)
  }
})

test('controller login updates the authenticated user and access-token provider', async () => {
  const session = {
    access_token: 'login-access-token',
    user: { id: 'login-user', email: 'login@example.test' },
  }
  const mock = createMockSupabaseAuth({
    signInResult: {
      data: { session, user: session.user },
      error: null,
    },
  })
  const controller = createAuthController({
    authService: createSupabaseAuthService(mock),
    fetchCurrentUser: async () => ({
      user: { id: 'login-user', email: 'login@example.test' },
      profile: { fullName: 'Login User', role: 'user' },
    }),
    setAccessTokenProvider,
  })
  const stop = controller.start()

  try {
    await waitFor(() => controller.getSnapshot().loading === false)
    const result = await controller.login({
      email: 'login@example.test',
      password: 'a-password',
    })
    assert.deepEqual(result.user, {
      id: 'login-user',
      email: 'login@example.test',
    })
    assert.equal(await getAccessToken(), 'login-access-token')
    await waitFor(() => controller.getSnapshot().profile !== null)
  } finally {
    stop()
    setAccessTokenProvider(null)
  }
})

test('missing Supabase configuration fails clearly and leaves no token provider', async () => {
  setAccessTokenProvider(() => 'stale-token')
  const controller = createAuthController({
    authService: null,
    fetchCurrentUser: async () => null,
    setAccessTokenProvider,
  })
  const stop = controller.start()

  try {
    assert.equal(controller.getSnapshot().loading, false)
    assert.equal(await getAccessToken(), null)
    await assert.rejects(
      controller.login({ email: 'user@example.test', password: 'password' }),
      (error) => {
        assert.ok(error instanceof AuthOperationError)
        assert.equal(error.code, 'AUTH_NOT_CONFIGURED')
        assert.match(error.message, /not configured/)
        return true
      },
    )
  } finally {
    stop()
    setAccessTokenProvider(null)
  }
})

test('missing or incomplete profiles do not clear a valid Auth session', async (t) => {
  const session = {
    access_token: 'valid-auth-session',
    user: { id: 'user-with-profile-issue', email: 'user@example.test' },
  }

  await t.test('missing profile returns a visible error but keeps the user authenticated', async () => {
    const mock = createMockSupabaseAuth({ session })
    const controller = createAuthController({
      authService: createSupabaseAuthService(mock),
      fetchCurrentUser: async () => {
        throw new ApiError('Profile not found.', {
          status: 404,
          code: 'NOT_FOUND',
        })
      },
      setAccessTokenProvider,
    })
    const stop = controller.start()

    try {
      await waitFor(
        () =>
          controller.getSnapshot().user !== null &&
          controller.getSnapshot().profileLoading === false &&
          controller.getSnapshot().error !== null,
      )
      assert.equal(controller.getSnapshot().user.id, session.user.id)
      assert.equal(controller.getSnapshot().profile, null)
      assert.equal(
        controller.getSnapshot().error,
        'Your account profile was not found.',
      )
      assert.equal(await getAccessToken(), 'valid-auth-session')
    } finally {
      stop()
      setAccessTokenProvider(null)
    }
  })

  await t.test('nullable optional fields are retained without logging out', async () => {
    const mock = createMockSupabaseAuth({ session })
    const controller = createAuthController({
      authService: createSupabaseAuthService(mock),
      fetchCurrentUser: async () => ({
        user: { id: session.user.id, email: session.user.email },
        profile: {
          fullName: null,
          faculty: null,
          role: 'user',
        },
      }),
      setAccessTokenProvider,
    })
    const stop = controller.start()

    try {
      await waitFor(() => controller.getSnapshot().profile !== null)
      assert.equal(controller.getSnapshot().user.id, session.user.id)
      assert.deepEqual(controller.getSnapshot().profile, {
        fullName: null,
        faculty: null,
        role: 'user',
      })
      assert.equal(controller.getSnapshot().error, null)
    } finally {
      stop()
      setAccessTokenProvider(null)
    }
  })
})

test('the existing auth API service requests only /auth/me with authentication', async () => {
  const calls = []
  const response = {
    user: { id: 'user-123', email: 'user@example.test' },
    profile: { fullName: 'Campus User', faculty: 'cs', role: 'user' },
  }
  const service = createAuthApiService({
    get(path, options) {
      calls.push({ path, options })
      return Promise.resolve(response)
    },
  })
  const controller = new AbortController()

  assert.deepEqual(
    await service.getCurrentUser({ signal: controller.signal }),
    response,
  )
  assert.equal(calls[0].path, 'auth/me')
  assert.equal(calls[0].options.auth, true)
  assert.equal(calls[0].options.signal, controller.signal)
})
