import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createConfiguredSupabaseClient,
  resolveSupabaseConfig,
} from '../src/config/supabase.js'
import { resolveAuthRedirects } from '../src/config/authRedirects.js'
import { getCooldownSeconds } from '../src/hooks/useEmailCooldown.js'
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
import {
  MIN_PASSWORD_LENGTH,
  getLoginVerificationResendEmail,
  isValidAuthEmail,
  validateLoginCredentials,
  validateRegistrationDetails,
} from '../src/utils/authValidation.js'

function createMockSupabaseAuth({
  session = null,
  signInResult,
  signUpResult,
  resendResult,
  passwordResetResult,
  updateUserResult,
  signOutResult,
  claimsByToken = {},
} = {}) {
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
        data: {
          session: null,
          user: {
            id: 'auth-user',
            email: options.email,
            email_confirmed_at: null,
            identities: [{ id: 'email-identity', provider: 'email' }],
          },
        },
        error: null,
      }
    },
    async resend(options) {
      calls.push({ method: 'resend', options })
      return resendResult ?? { data: {}, error: null }
    },
    async resetPasswordForEmail(email, options) {
      calls.push({ method: 'resetPasswordForEmail', email, options })
      return passwordResetResult ?? { data: {}, error: null }
    },
    async updateUser(attributes) {
      calls.push({ method: 'updateUser', attributes })
      return updateUserResult ?? {
        data: { user: currentSession?.user ?? { id: 'updated-user' } },
        error: null,
      }
    },
    async signOut(options) {
      calls.push(options ? { method: 'signOut', options } : { method: 'signOut' })
      if (signOutResult?.error) {
        return signOutResult
      }
      currentSession = null
      authStateListener?.('SIGNED_OUT', null)
      return signOutResult ?? { error: null }
    },
    async getSession() {
      calls.push({ method: 'getSession' })
      return { data: { session: currentSession }, error: null }
    },
    async getClaims(accessToken) {
      calls.push({ method: 'getClaims', accessToken })
      const configured = claimsByToken[accessToken]
      if (configured?.error) {
        return { data: null, error: configured.error }
      }
      if (configured) {
        return {
          data: { claims: configured.claims ?? configured },
          error: null,
        }
      }
      return {
        data: {
          claims: {
            sub: currentSession?.user?.id,
            exp: Math.floor(Date.now() / 1000) + 3600,
            amr: [{ method: 'password' }],
          },
        },
        error: null,
      }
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

function createMemoryStorage() {
  const values = new Map()
  return {
    getItem(key) {
      return values.get(key) ?? null
    },
    removeItem(key) {
      values.delete(key)
    },
    setItem(key, value) {
      values.set(key, value)
    },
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

  test('validates explicit same-origin email verification and reset redirects', () => {
    const configured = resolveAuthRedirects(
      {
        VITE_SUPABASE_EMAIL_REDIRECT_URL:
          'http://localhost:5173/email-confirmation',
        VITE_SUPABASE_PASSWORD_RESET_REDIRECT_URL:
          'http://localhost:5173/reset-password',
      },
      'http://localhost:5173',
    )
    assert.equal(
      configured.emailRedirectTo,
      'http://localhost:5173/email-confirmation',
    )
    assert.equal(
      configured.passwordResetRedirectTo,
      'http://localhost:5173/reset-password',
    )
    assert.equal(configured.emailRedirectError, null)
    assert.equal(configured.passwordResetRedirectError, null)

    const invalid = resolveAuthRedirects(
      {
        VITE_SUPABASE_EMAIL_REDIRECT_URL: 'https://other.example/email-confirmation',
        VITE_SUPABASE_PASSWORD_RESET_REDIRECT_URL:
          'http://remote.example/reset-password',
      },
      'https://app.example',
    )
    assert.equal(invalid.emailRedirectTo, null)
    assert.equal(invalid.passwordResetRedirectTo, null)
    assert.match(invalid.emailRedirectError, /VITE_SUPABASE_EMAIL_REDIRECT_URL/)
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
      assert.equal(
        error.message,
        'The email or password is incorrect. Please check your details and try again.',
      )
      assert.equal(error.message.includes('SECRET'), false)
      return true
    },
  )
})

test('maps unverified login separately from generic invalid credentials, including HTTP 400', () => {
  const unverified = toAuthOperationError(
    {
      code: 'email_not_confirmed',
      status: 400,
      message: 'SECRET provider detail',
    },
    'login',
  )
  assert.equal(unverified.code, 'EMAIL_NOT_CONFIRMED')
  assert.match(unverified.message, /verify your email address/i)
  assert.doesNotMatch(unverified.message, /SECRET/)

  const invalidCredentials = toAuthOperationError(
    { status: 400, message: 'SECRET provider detail' },
    'login',
  )
  assert.equal(invalidCredentials.code, 'INVALID_CREDENTIALS')
  assert.equal(
    invalidCredentials.message,
    'The email or password is incorrect. Please check your details and try again.',
  )
  assert.doesNotMatch(invalidCredentials.message, /SECRET/)
})

test('registers user metadata through Auth, handles email confirmation, and signs out', async () => {
  const mock = createMockSupabaseAuth()
  const service = createSupabaseAuthService(mock, {
    emailRedirectTo: 'http://localhost:5173/email-confirmation',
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
  assert.equal(registration.canResendVerification, true)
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
      emailRedirectTo: 'http://localhost:5173/email-confirmation',
    },
  })
  assert.equal(
    Object.hasOwn(mock.calls[0].options.options.data, 'role'),
    false,
  )

  await service.logout()
  assert.equal(mock.calls.at(-1).method, 'signOut')

  const ambiguousSignup = createMockSupabaseAuth({
    signUpResult: {
      data: {
        session: null,
        user: {
          id: 'existing-user',
          email: 'new@example.test',
          email_confirmed_at: null,
          identities: [],
        },
      },
      error: null,
    },
  })
  const ambiguousResult = await createSupabaseAuthService(
    ambiguousSignup,
    { emailRedirectTo: 'http://localhost:5173/email-confirmation' },
  ).register({
    email: 'new@example.test',
    password: 'a-strong-password',
    fullName: 'Campus User',
    studentId: 'IT23844292',
    faculty: 'cs',
  })
  assert.equal(ambiguousResult.canResendVerification, false)
})

test('resends verification and requests password reset with explicit redirects', async () => {
  const mock = createMockSupabaseAuth()
  const service = createSupabaseAuthService(mock, {
    emailRedirectTo: 'http://localhost:5173/email-confirmation',
    passwordResetRedirectTo: 'http://localhost:5173/reset-password',
  })

  await service.resendVerificationEmail('  user@example.test ')
  await service.requestPasswordReset(' user@example.test ')

  assert.deepEqual(mock.calls[0], {
    method: 'resend',
    options: {
      type: 'signup',
      email: 'user@example.test',
      options: {
        emailRedirectTo: 'http://localhost:5173/email-confirmation',
      },
    },
  })
  assert.deepEqual(mock.calls[1], {
    method: 'resetPasswordForEmail',
    email: 'user@example.test',
    options: { redirectTo: 'http://localhost:5173/reset-password' },
  })

  await assert.rejects(
    service.requestPasswordReset('not-an-email'),
    (error) => error.code === 'INVALID_EMAIL',
  )
  assert.equal(mock.calls.length, 2)
})

test('email operations surface sanitized errors and require a configured redirect', async () => {
  const failedResend = createMockSupabaseAuth({
    resendResult: {
      data: null,
      error: { code: 'over_email_send_rate_limit', message: 'SECRET detail' },
    },
  })
  await assert.rejects(
    createSupabaseAuthService(failedResend, {
      emailRedirectTo: 'http://localhost:5173/email-confirmation',
    }).resendVerificationEmail('user@example.test'),
    (error) => {
      assert.equal(error.code, 'RATE_LIMITED')
      assert.doesNotMatch(error.message, /SECRET/)
      return true
    },
  )

  await assert.rejects(
    createSupabaseAuthService(createMockSupabaseAuth()).requestPasswordReset(
      'user@example.test',
    ),
    (error) => error.code === 'AUTH_REDIRECT_NOT_CONFIGURED',
  )

  const accountSpecificError = {
    code: 'user_already_exists',
    message: 'SECRET account detail',
  }
  const failedPasswordReset = createMockSupabaseAuth({
    passwordResetResult: { data: null, error: accountSpecificError },
  })
  await assert.rejects(
    createSupabaseAuthService(failedPasswordReset, {
    passwordResetRedirectTo: 'http://localhost:5173/reset-password',
    }).requestPasswordReset('user@example.test'),
    (error) => {
    assert.equal(error.code, 'AUTH_OPERATION_FAILED')
    assert.match(error.message, /couldn't send password reset instructions/i)
    assert.doesNotMatch(error.message, /SECRET|account|email exists/i)
    return true
    },
  )
})

test('password update uses Supabase Auth and maps expired recovery sessions safely', async () => {
  const mock = createMockSupabaseAuth()
  const service = createSupabaseAuthService(mock)
  await service.updatePassword('new-password-123')
  assert.deepEqual(mock.calls[0], {
    method: 'updateUser',
    attributes: { password: 'new-password-123' },
  })

  const expiredSession = createMockSupabaseAuth({
    updateUserResult: {
      data: null,
      error: { status: 401, message: 'SECRET token detail' },
    },
  })
  await assert.rejects(
    createSupabaseAuthService(expiredSession).updatePassword('new-password-123'),
    (error) => {
      assert.equal(error.code, 'PASSWORD_RECOVERY_EXPIRED')
      assert.doesNotMatch(error.message, /SECRET/)
      return true
    },
  )
})

test('only signed, unexpired recovery claims establish password-recovery sessions', async () => {
  const session = {
    access_token: 'recovery-access-token',
    user: { id: 'recovery-user', email: 'recovery@example.test' },
  }
  const recoveryClaims = {
    sub: session.user.id,
    exp: Math.floor(Date.now() / 1000) + 3600,
    amr: [{ method: 'recovery' }],
  }
  const validMock = createMockSupabaseAuth({
    claimsByToken: { [session.access_token]: recoveryClaims },
  })
  const service = createSupabaseAuthService(validMock)
  assert.equal(await service.isPasswordRecoverySession(session), true)
  assert.deepEqual(validMock.calls[0], {
    method: 'getClaims',
    accessToken: session.access_token,
  })

  const expiredMock = createMockSupabaseAuth({
    claimsByToken: {
      [session.access_token]: {
        ...recoveryClaims,
        exp: Math.floor(Date.now() / 1000) - 1,
      },
    },
  })
  assert.equal(
    await createSupabaseAuthService(expiredMock).isPasswordRecoverySession(session),
    false,
  )

  const invalidMock = createMockSupabaseAuth({
    claimsByToken: {
      [session.access_token]: {
        error: { code: 'bad_jwt', message: 'SECRET invalid token details' },
      },
    },
  })
  await assert.rejects(
    createSupabaseAuthService(invalidMock).isPasswordRecoverySession(session),
    (error) => {
      assert.equal(error.code, 'PASSWORD_RECOVERY_VERIFICATION_FAILED')
      assert.doesNotMatch(error.message, /SECRET/)
      return true
    },
  )

  const mismatchedMock = createMockSupabaseAuth({
    claimsByToken: {
      [session.access_token]: { ...recoveryClaims, sub: 'another-user' },
    },
  })
  assert.equal(
    await createSupabaseAuthService(mismatchedMock).isPasswordRecoverySession(session),
    false,
  )

  const nonRecoveryMock = createMockSupabaseAuth({
    claimsByToken: {
      [session.access_token]: {
        ...recoveryClaims,
        amr: [{ method: 'password' }],
      },
    },
  })
  assert.equal(
    await createSupabaseAuthService(nonRecoveryMock).isPasswordRecoverySession(session),
    false,
  )
})

test('a PASSWORD_RECOVERY event establishes state and a verified session restores after refresh', async () => {
  const session = {
    access_token: 'recovery-access-token',
    user: { id: 'recovery-user', email: 'recovery@example.test' },
  }
  const recoveryClaims = {
    sub: session.user.id,
    exp: Math.floor(Date.now() / 1000) + 3600,
    amr: [{ method: 'recovery' }],
  }
  const mock = createMockSupabaseAuth({
    claimsByToken: { [session.access_token]: recoveryClaims },
  })
  const controller = createAuthController({
    authService: createSupabaseAuthService(mock),
    fetchCurrentUser: async () => ({
      user: session.user,
      profile: { fullName: 'Recovery User', role: 'user' },
    }),
    setAccessTokenProvider,
  })
  const stop = controller.start()

  try {
    await waitFor(() => controller.getSnapshot().loading === false)
    await assert.rejects(
      controller.updatePassword('new-password-123'),
      (error) => error.code === 'PASSWORD_RECOVERY_REQUIRED',
    )

    mock.auth.emit('PASSWORD_RECOVERY', session)
    await waitFor(() => controller.getSnapshot().isPasswordRecovery)
    assert.equal(
      mock.calls.some(
        (call) =>
          call.method === 'getClaims' &&
          call.accessToken === session.access_token,
      ),
      true,
    )
    await controller.logout()
    assert.equal(controller.getSnapshot().isPasswordRecovery, false)
  } finally {
    stop()
    setAccessTokenProvider(null)
  }

  const restoredMock = createMockSupabaseAuth({
    session,
    claimsByToken: { [session.access_token]: recoveryClaims },
  })
  const restoredController = createAuthController({
    authService: createSupabaseAuthService(restoredMock),
    fetchCurrentUser: async () => ({
      user: session.user,
      profile: { fullName: 'Recovery User', role: 'user' },
    }),
    setAccessTokenProvider,
  })
  const stopRestored = restoredController.start()

  try {
    await waitFor(
      () =>
        restoredController.getSnapshot().loading === false &&
        !restoredController.getSnapshot().isPasswordRecoveryChecking &&
        restoredController.getSnapshot().isPasswordRecovery,
    )
    const result = await restoredController.updatePassword('new-password-123')
    assert.equal(result.logoutWarning, null)
    assert.equal(restoredController.getSnapshot().isPasswordRecovery, false)
    assert.equal(restoredController.getSnapshot().user, null)
    assert.deepEqual(
      restoredMock.calls.find((call) => call.method === 'signOut'),
      { method: 'signOut', options: { scope: 'local' } },
    )
    await assert.rejects(
      restoredController.updatePassword('another-password-123'),
      (error) => error.code === 'PASSWORD_RECOVERY_REQUIRED',
    )
    assert.equal(
      restoredMock.calls.some((call) => call.method === 'updateUser'),
      true,
    )
    assert.equal(
      restoredMock.calls.filter((call) => call.method === 'updateUser').length,
      1,
    )
  } finally {
    stopRestored()
    setAccessTokenProvider(null)
  }
})

test('stale recovery verification cannot authorize a different session', async () => {
  const pendingVerification = {}
  pendingVerification.promise = new Promise((resolve) => {
    pendingVerification.resolve = resolve
  })
  const listeners = new Set()
  let updatePasswordCalls = 0
  const authService = {
    subscribeToAuthChanges(callback) {
      listeners.add(callback)
      return { unsubscribe: () => listeners.delete(callback) }
    },
    async getSession() {
      return null
    },
    isPasswordRecoverySession() {
      return pendingVerification.promise
    },
    async updatePassword() {
      updatePasswordCalls += 1
      return null
    },
  }
  const controller = createAuthController({
    authService,
    fetchCurrentUser: async () => ({ user: null, profile: null }),
    setAccessTokenProvider,
  })
  const stop = controller.start()
  const recoverySession = {
    access_token: 'pending-recovery-token',
    user: { id: 'recovery-user', email: 'recovery@example.test' },
  }
  const otherSession = {
    access_token: 'other-user-token',
    user: { id: 'other-user', email: 'other@example.test' },
  }

  try {
    await waitFor(() => controller.getSnapshot().loading === false)
    for (const listener of listeners) {
      listener('PASSWORD_RECOVERY', recoverySession)
    }
    await waitFor(() => controller.getSnapshot().isPasswordRecoveryChecking)
    for (const listener of listeners) {
      listener('TOKEN_REFRESHED', otherSession)
    }
    pendingVerification.resolve(true)
    await waitFor(
      () => !controller.getSnapshot().isPasswordRecoveryChecking,
    )
    assert.equal(controller.getSnapshot().isPasswordRecovery, false)
    await assert.rejects(
      controller.updatePassword('new-password-123'),
      (error) => error.code === 'PASSWORD_RECOVERY_REQUIRED',
    )
    assert.equal(updatePasswordCalls, 0)
  } finally {
    stop()
    setAccessTokenProvider(null)
  }
})

test('normal sign-in, restored sessions, and a stored marker do not authorize password reset', async () => {
  const session = {
    access_token: 'ordinary-access-token',
    user: { id: 'ordinary-user', email: 'ordinary@example.test' },
  }
  const storage = createMemoryStorage()
  storage.setItem('smart-campus-password-recovery-user', session.user.id)
  const mock = createMockSupabaseAuth()
  const controller = createAuthController({
    authService: createSupabaseAuthService(mock),
    fetchCurrentUser: async () => ({ user: session.user, profile: null }),
    setAccessTokenProvider,
    recoveryStorage: storage,
  })
  const stop = controller.start()

  try {
    await waitFor(() => controller.getSnapshot().loading === false)
    mock.auth.emit('SIGNED_IN', session)
    await waitFor(() => controller.getSnapshot().user?.id === session.user.id)
    assert.equal(controller.getSnapshot().isPasswordRecovery, false)
    await assert.rejects(
      controller.updatePassword('new-password-123'),
      (error) => error.code === 'PASSWORD_RECOVERY_REQUIRED',
    )
    assert.equal(
      mock.calls.some((call) => call.method === 'updateUser'),
      false,
    )
  } finally {
    stop()
    setAccessTokenProvider(null)
  }

  const restoredMock = createMockSupabaseAuth({ session })
  const restoredController = createAuthController({
    authService: createSupabaseAuthService(restoredMock),
    fetchCurrentUser: async () => ({ user: session.user, profile: null }),
    setAccessTokenProvider,
    recoveryStorage: storage,
  })
  const stopRestored = restoredController.start()

  try {
    await waitFor(
      () =>
        restoredController.getSnapshot().loading === false &&
        !restoredController.getSnapshot().isPasswordRecoveryChecking,
    )
    assert.equal(restoredController.getSnapshot().isPasswordRecovery, false)
    await assert.rejects(
      restoredController.updatePassword('new-password-123'),
      (error) => error.code === 'PASSWORD_RECOVERY_REQUIRED',
    )
  } finally {
    stopRestored()
    setAccessTokenProvider(null)
  }
})

test('expired or invalid recovery claims cannot reach the password update API', async () => {
  const session = {
    access_token: 'expired-recovery-token',
    user: { id: 'expired-user', email: 'expired@example.test' },
  }
  const recoveryClaims = {
    sub: session.user.id,
    exp: Math.floor(Date.now() / 1000) - 1,
    amr: [{ method: 'recovery' }],
  }
  const invalidCases = [
    {
      claimsByToken: { [session.access_token]: recoveryClaims },
      verificationError: false,
    },
    {
      claimsByToken: {
        [session.access_token]: {
          error: { code: 'bad_jwt', message: 'SECRET invalid token' },
        },
      },
      verificationError: true,
    },
  ]

  for (const { verificationError, ...options } of invalidCases) {
    const mock = createMockSupabaseAuth({ session, ...options })
    const controller = createAuthController({
      authService: createSupabaseAuthService(mock),
      fetchCurrentUser: async () => ({ user: session.user, profile: null }),
      setAccessTokenProvider,
    })
    const stop = controller.start()

    try {
      await waitFor(
        () =>
          controller.getSnapshot().loading === false &&
          !controller.getSnapshot().isPasswordRecoveryChecking,
      )
      assert.equal(controller.getSnapshot().isPasswordRecovery, false)
      assert.equal(
        controller.getSnapshot().isPasswordRecoveryVerificationError,
        verificationError,
      )
      await assert.rejects(
        controller.updatePassword('new-password-123'),
        (error) => error.code === 'PASSWORD_RECOVERY_REQUIRED',
      )
      assert.equal(
        mock.calls.some((call) => call.method === 'updateUser'),
        false,
      )
    } finally {
      stop()
      setAccessTokenProvider(null)
    }
  }
})

test('email validation and resend cooldown use a minimum duration', () => {
  assert.equal(isValidAuthEmail('  person@example.test '), true)
  assert.equal(isValidAuthEmail('not-an-email'), false)
  assert.equal(
    getLoginVerificationResendEmail(
      { code: 'EMAIL_NOT_CONFIRMED' },
      '  person@example.test ',
    ),
    'person@example.test',
  )
  assert.equal(
    getLoginVerificationResendEmail(
      { code: 'INVALID_CREDENTIALS' },
      'person@example.test',
    ),
    '',
  )
  assert.equal(
    getLoginVerificationResendEmail(
      { code: 'EMAIL_NOT_CONFIRMED' },
      'not-an-email',
    ),
    '',
  )
  assert.equal(
    getLoginVerificationResendEmail(null, 'person@example.test'),
    '',
  )
  assert.equal(MIN_PASSWORD_LENGTH, 8)
  assert.deepEqual(
    validateLoginCredentials({ email: '', password: '' }),
    {
      email: 'Enter your email address.',
      password: 'Enter your password.',
    },
  )
  assert.deepEqual(
    validateLoginCredentials({ email: 'invalid', password: 'secret' }),
    { email: 'Enter a valid email address.' },
  )
  assert.deepEqual(
    validateRegistrationDetails({
      fullName: '',
      studentId: '',
      email: 'invalid',
      faculty: '',
      phone: '',
      password: 'short',
    }),
    {
      name: 'Enter your full name.',
      student_id: 'Enter your student ID.',
      email: 'Enter a valid email address.',
      faculty: 'Select your faculty.',
      password: 'Use at least 8 characters.',
    },
  )
  assert.deepEqual(
    validateRegistrationDetails({
      fullName: 'Campus User',
      studentId: 'IT-100',
      email: 'user@example.test',
      faculty: 'cs',
      phone: '123',
      password: 'strong-password',
    }),
    {},
  )
  assert.equal(
    validateRegistrationDetails({
      fullName: 'Campus User',
      studentId: 'IT-100',
      email: 'user@example.test',
      faculty: 'D'.repeat(101),
      phone: '',
      password: 'strong-password',
    }).faculty,
    'Your department or faculty must be 100 characters or fewer.',
  )
  assert.equal(getCooldownSeconds(61_000, 30_000), 31)
  assert.equal(getCooldownSeconds(30_000, 30_000), 0)
  assert.equal(getCooldownSeconds(29_000, 30_000), 0)
})

test('maps provider failures to safe user-facing messages', () => {
  const error = toAuthOperationError(
    { code: 'user_already_exists', message: 'SECRET provider details' },
    'register',
  )
  assert.equal(error.code, 'REGISTRATION_FAILED')
  assert.equal(
    error.message,
    "We couldn't create your account right now. Please check your details and try again.",
  )
  assert.equal(error.message.includes('SECRET'), false)
})

test('email verification state trusts only Supabase email_confirmed_at', async () => {
  const cases = [
    { email_confirmed_at: '2025-01-01T00:00:00Z', confirmed_at: null, expected: true },
    { email_confirmed_at: null, confirmed_at: '2025-01-01T00:00:00Z', expected: false },
    { confirmed_at: '2025-01-01T00:00:00Z', expected: null },
    { email_confirmed_at: '', expected: null },
  ]

  for (const { expected, ...user } of cases) {
    const controller = createAuthController({
      authService: {
        async login() {
          return { session: null, user: { id: 'email-user', ...user } }
        },
      },
      setAccessTokenProvider: () => {},
    })
    const result = await controller.login({
      email: 'user@example.test',
      password: 'a-password',
    })
    assert.equal(result.user.emailVerified, expected)
  }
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
      emailVerified: null,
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
      emailVerified: null,
    })
    assert.equal(await getAccessToken(), 'login-access-token')
    await waitFor(() => controller.getSnapshot().profile !== null)
  } finally {
    stop()
    setAccessTokenProvider(null)
  }
})

test('profile updates refresh shared auth state without changing the trusted role', async () => {
  const session = {
    access_token: 'profile-update-token',
    user: { id: 'profile-user', email: 'profile@example.test' },
  }
  const mock = createMockSupabaseAuth({ session })
  let latestProfile = {
    fullName: 'Before Update',
    studentId: 'SC-100',
    faculty: 'cs',
    phone: null,
    role: 'user',
  }
  const controller = createAuthController({
    authService: createSupabaseAuthService(mock),
    profileService: {
      async updateCurrentProfile(fields) {
        latestProfile = { ...latestProfile, ...fields }
        return fields
      },
    },
    fetchCurrentUser: async () => ({
      user: session.user,
      profile: latestProfile,
    }),
    setAccessTokenProvider,
  })
  const stop = controller.start()

  try {
    await waitFor(() => controller.getSnapshot().profile !== null)
    const result = await controller.updateProfile({
      fullName: 'Updated User',
      studentId: 'SC-200',
      faculty: 'math',
      phone: '+1 555 123 4567',
    })
    assert.deepEqual(result, {
      fullName: 'Updated User',
      studentId: 'SC-200',
      faculty: 'math',
      phone: '+1 555 123 4567',
      role: 'user',
    })
    assert.deepEqual(controller.getSnapshot().profile, result)
  } finally {
    stop()
    setAccessTokenProvider(null)
  }
})

test('logout failures preserve the session and return a sanitized error', async () => {
  const session = {
    access_token: 'logout-failure-token',
    user: { id: 'logout-user', email: 'logout@example.test' },
  }
  const mock = createMockSupabaseAuth({
    session,
    signOutResult: {
      error: { status: 503, message: 'SECRET sign-out details' },
    },
  })
  const controller = createAuthController({
    authService: createSupabaseAuthService(mock),
    fetchCurrentUser: async () => ({
      user: session.user,
      profile: { fullName: 'Logout User', role: 'user' },
    }),
    setAccessTokenProvider,
  })
  const stop = controller.start()

  try {
    await waitFor(() => controller.getSnapshot().profile !== null)
    await assert.rejects(controller.logout(), (error) => {
      assert.equal(error.code, 'AUTH_OPERATION_FAILED')
      assert.equal(
        error.message,
        "We couldn't sign you out right now. Please try again shortly.",
      )
      assert.doesNotMatch(error.message, /SECRET/)
      return true
    })
    assert.equal(controller.getSnapshot().user.id, session.user.id)
    assert.equal(controller.getSnapshot().profile.fullName, 'Logout User')
    assert.equal(await getAccessToken(), session.access_token)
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

test('profile verification can recover through an explicit retry', async () => {
  const session = {
    access_token: 'retry-profile-session',
    user: { id: 'retry-profile-user', email: 'retry@example.test' },
  }
  const mock = createMockSupabaseAuth({ session })
  let profileRequests = 0
  const controller = createAuthController({
    authService: createSupabaseAuthService(mock),
    fetchCurrentUser: async () => {
      profileRequests += 1
      if (profileRequests === 1) {
        throw new ApiError('Profile service unavailable.', {
          status: 503,
          code: 'SERVICE_UNAVAILABLE',
        })
      }
      return {
        user: { id: session.user.id, email: session.user.email },
        profile: { fullName: 'Retry User', role: 'user' },
      }
    },
    setAccessTokenProvider,
  })
  const stop = controller.start()

  try {
    await waitFor(
      () =>
        controller.getSnapshot().profileLoading === false &&
        controller.getSnapshot().error !== null,
    )
    assert.equal(profileRequests, 1)

    const retry = controller.refreshProfile()
    assert.equal(controller.getSnapshot().profileLoading, true)
    assert.equal(controller.getSnapshot().error, null)
    await retry

    assert.equal(controller.getSnapshot().profileLoading, false)
    assert.equal(controller.getSnapshot().error, null)
    assert.deepEqual(controller.getSnapshot().profile, {
      fullName: 'Retry User',
      role: 'user',
    })
    assert.equal(profileRequests, 2)
  } finally {
    stop()
    setAccessTokenProvider(null)
  }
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
