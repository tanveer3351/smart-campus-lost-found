import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

process.env.PORT = '3000'
process.env.CLIENT_ORIGIN = 'http://localhost:5173'
process.env.NODE_ENV = 'test'
process.env.SUPABASE_URL = 'https://unit-test.supabase.co'
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_unit_test_key'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_unit_test_key'
delete process.env.SUPABASE_ANON_KEY

const { createApp } = await import('../src/app.js')
const { createPublicStatsController } = await import(
  '../src/controllers/publicStats.controller.js'
)
const {
  createUserSupabaseClient,
  supabaseServiceRoleClient,
} = await import('../src/config/supabase.js')

const users = {
  userToken: {
    id: '10000000-0000-4000-8000-000000000001',
    email: 'user@example.test',
    app_metadata: { role: 'admin' },
    user_metadata: { privateNote: 'must not be returned' },
  },
  adminToken: {
    id: '10000000-0000-4000-8000-000000000002',
    email: 'admin@example.test',
    app_metadata: { role: 'user' },
  },
  noProfileToken: {
    id: '10000000-0000-4000-8000-000000000003',
    email: 'missing@example.test',
  },
  invalidRoleToken: {
    id: '10000000-0000-4000-8000-000000000004',
    email: 'invalid@example.test',
  },
  profileErrorToken: {
    id: '10000000-0000-4000-8000-000000000005',
    email: 'error@example.test',
  },
  profileThrowToken: {
    id: '10000000-0000-4000-8000-000000000006',
    email: 'throw@example.test',
  },
}

function createMockClients({
  profiles = {},
  authErrors = {},
  authThrows = {},
  profileThrows = [],
} = {}) {
  const authCalls = []
  const userClientTokens = []
  const profileQueries = []

  const authClient = {
    auth: {
      async getUser(token) {
        authCalls.push(token)
        if (authThrows[token]) {
          throw new Error('Sensitive Auth transport detail.')
        }
        if (authErrors[token]) {
          return { data: { user: null }, error: authErrors[token] }
        }
        return {
          data: { user: users[token] ?? null },
          error: null,
        }
      },
    },
  }

  function userSupabaseClientFactory(token) {
    userClientTokens.push(token)
    return {
      from(table) {
        assert.equal(table, 'profiles')
        return {
          select(columns) {
            return {
              eq(column, value) {
                profileQueries.push({ columns, column, value, token })
                return {
                  async maybeSingle() {
                    if (profileThrows.includes(value)) {
                      throw new Error('Sensitive database transport detail.')
                    }
                    const profile = profiles[value]
                    return profile?.error
                      ? { data: null, error: profile.error }
                      : { data: profile ?? null, error: null }
                  },
                }
              },
            }
          },
        }
      },
    }
  }

  return {
    authCalls,
    authClient,
    profileQueries,
    userClientTokens,
    userSupabaseClientFactory,
  }
}

function createTestApp(options) {
  return createApp({
    authClient: options.authClient,
    userSupabaseClientFactory: options.userSupabaseClientFactory,
  })
}

async function withServer(app, callback) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()

  try {
    return await callback(`http://127.0.0.1:${address.port}`)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

async function readJson(response) {
  return {
    body: await response.json(),
    status: response.status,
  }
}

function validateEnvironment(childEnv) {
  return spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "import('./src/config/env.js')"],
    {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: childEnv,
      encoding: 'utf8',
    },
  )
}

test('health remains public and protected routes reject missing or malformed Bearer tokens', async () => {
  const clients = createMockClients()

  await withServer(createTestApp(clients), async (baseUrl) => {
    const health = await readJson(await fetch(`${baseUrl}/api/v1/health`))
    assert.equal(health.status, 200)
    assert.equal(health.body.success, true)

    for (const authorization of [undefined, 'Basic token', 'Bearer', 'Bearer token extra']) {
      const headers = authorization ? { authorization } : {}
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/auth/me`, { headers }),
      )
      assert.equal(response.status, 401)
      assert.equal(response.body.success, false)
    }
  })

  assert.deepEqual(clients.authCalls, [])
  assert.deepEqual(clients.userClientTokens, [])
})

test('invalid and expired tokens are rejected without leaking provider details', async () => {
  const clients = createMockClients({
    authErrors: {
      invalidToken: { status: 401, message: 'SECRET invalid-token detail' },
      expiredToken: { status: 401, message: 'SECRET expired-token detail' },
    },
  })

  await withServer(createTestApp(clients), async (baseUrl) => {
    for (const token of ['invalidToken', 'expiredToken']) {
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/auth/me`, {
          headers: { authorization: `Bearer ${token}` },
        }),
      )
      assert.equal(response.status, 401)
      assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
    }
  })

  assert.deepEqual(clients.userClientTokens, [])
})

test('valid identity comes from Supabase and the same token scopes profile access', async () => {
  const userId = users.userToken.id
  const clients = createMockClients({
    profiles: {
      [userId]: {
        full_name: 'Campus User',
        faculty: 'Computer Science',
        role: 'user',
        phone: '+1 555 123 4567',
        student_id: 'SC-1234',
      },
    },
  })

  await withServer(createTestApp(clients), async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/auth/me?user_id=attacker-id`, {
        headers: {
          authorization: 'Bearer userToken',
          'x-user-id': 'attacker-id',
        },
      }),
    )

    assert.equal(response.status, 200)
    assert.deepEqual(response.body.data, {
      user: { id: userId, email: 'user@example.test' },
      profile: {
        fullName: 'Campus User',
        studentId: 'SC-1234',
        faculty: 'Computer Science',
        phone: '+1 555 123 4567',
        role: 'user',
      },
    })
    assert.equal(JSON.stringify(response.body).includes('privateNote'), false)
    assert.deepEqual(clients.authCalls, ['userToken'])
    assert.deepEqual(clients.userClientTokens, ['userToken'])
    assert.deepEqual(clients.profileQueries, [
      {
        columns: 'full_name, student_id, faculty, phone, role',
        column: 'id',
        value: userId,
        token: 'userToken',
      },
    ])
  })
})

test('administrator authorization uses the database profile role, not token metadata', async () => {
  const clients = createMockClients({
    profiles: {
      [users.userToken.id]: { role: 'user' },
      [users.adminToken.id]: { role: 'admin' },
    },
  })

  await withServer(createTestApp(clients), async (baseUrl) => {
    const ordinaryUser = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/access-check`, {
        headers: { authorization: 'Bearer userToken' },
      }),
    )
    assert.equal(ordinaryUser.status, 403)

    const administrator = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/access-check`, {
        headers: { authorization: 'Bearer adminToken' },
      }),
    )
    assert.equal(administrator.status, 200)
    assert.deepEqual(administrator.body.data, { authorized: true })
  })

  assert.deepEqual(clients.profileQueries.map(({ value }) => value), [
    users.userToken.id,
    users.adminToken.id,
  ])
})

test('missing profiles and unexpected roles fail closed', async () => {
  const clients = createMockClients({
    profiles: {
      [users.invalidRoleToken.id]: { role: 'superadmin' },
    },
  })

  await withServer(createTestApp(clients), async (baseUrl) => {
    const missingMe = await readJson(
      await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { authorization: 'Bearer noProfileToken' },
      }),
    )
    assert.equal(missingMe.status, 404)

    const missingAdmin = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/access-check`, {
        headers: { authorization: 'Bearer noProfileToken' },
      }),
    )
    assert.equal(missingAdmin.status, 403)

    const invalidRole = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/access-check`, {
        headers: { authorization: 'Bearer invalidRoleToken' },
      }),
    )
    assert.equal(invalidRole.status, 403)
  })
})

test('authentication and profile-service failures return sanitized service errors', async () => {
  const clients = createMockClients({
    authThrows: { authUnavailable: true },
    profiles: {
      [users.profileErrorToken.id]: {
        error: { message: 'SECRET database error detail' },
      },
    },
    profileThrows: [users.profileThrowToken.id],
  })

  await withServer(createTestApp(clients), async (baseUrl) => {
    const authFailure = await readJson(
      await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { authorization: 'Bearer authUnavailable' },
      }),
    )
    assert.equal(authFailure.status, 503)
    assert.equal(JSON.stringify(authFailure.body).includes('Sensitive'), false)

    for (const token of ['profileErrorToken', 'profileThrowToken']) {
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/admin/access-check`, {
          headers: { authorization: `Bearer ${token}` },
        }),
      )
      assert.equal(response.status, 503)
      assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
      assert.equal(JSON.stringify(response.body).includes('Sensitive'), false)
    }
  })
})

test('the real user-scoped client forwards the access token on database requests', async () => {
  const originalFetch = globalThis.fetch
  let authorizationHeader
  let apiKeyHeader

  globalThis.fetch = async (_url, init) => {
    const headers = new Headers(init.headers)
    authorizationHeader = headers.get('authorization')
    apiKeyHeader = headers.get('apikey')
    return new Response(JSON.stringify({ role: 'user' }), {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'content-range': '0-0/1',
      },
    })
  }

  try {
    const client = createUserSupabaseClient('verified-user-access-token')
    const result = await client
      .from('profiles')
      .select('role')
      .eq('id', users.userToken.id)
      .maybeSingle()

    assert.equal(result.error, null)
    assert.equal(authorizationHeader, 'Bearer verified-user-access-token')
    assert.equal(apiKeyHeader, 'sb_publishable_unit_test_key')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('the service-role client does not send new secret keys as bearer tokens', async () => {
  const originalFetch = globalThis.fetch
  let authorizationHeader
  let apiKeyHeader

  globalThis.fetch = async (_url, init) => {
    const headers = new Headers(init.headers)
    authorizationHeader = headers.get('authorization')
    apiKeyHeader = headers.get('apikey')
    return new Response('[]', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }

  try {
    const result = await supabaseServiceRoleClient
      .from('items')
      .select('id')
      .limit(1)

    assert.equal(result.error, null)
    assert.equal(apiKeyHeader, 'sb_secret_unit_test_key')
    assert.equal(authorizationHeader, null)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('active-user stats query works with the server-side service-role client', async () => {
  const originalFetch = globalThis.fetch
  let capturedRequest

  globalThis.fetch = async (input, init) => {
    const requestUrl = input instanceof Request ? input.url : String(input)
    const headers = new Headers(init.headers)
    capturedRequest = {
      url: new URL(requestUrl),
      method: init.method,
      apiKey: headers.get('apikey'),
      authorization: headers.get('authorization'),
      prefer: headers.get('prefer'),
    }
    return new Response(null, {
      status: 200,
      headers: { 'content-range': '0-0/37' },
    })
  }

  try {
    const controller = createPublicStatsController({
      serviceRoleSupabaseClient: supabaseServiceRoleClient,
    })
    const response = {
      statusCode: 200,
      status(code) {
        this.statusCode = code
        return this
      },
      json(body) {
        this.body = body
        return this
      },
    }

    await controller.getActiveUserCount({}, response)

    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.body.data, { count: 37 })
    assert.equal(capturedRequest.url.pathname, '/rest/v1/profiles')
    assert.equal(capturedRequest.url.searchParams.get('select'), 'id')
    assert.equal(capturedRequest.url.searchParams.get('role'), 'eq.user')
    assert.equal(capturedRequest.method, 'HEAD')
    assert.equal(capturedRequest.apiKey, 'sb_secret_unit_test_key')
    assert.equal(capturedRequest.authorization, null)
    assert.match(capturedRequest.prefer, /count=exact/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('missing Supabase configuration fails with sanitized guidance', () => {
  const childEnv = { ...process.env }
  delete childEnv.SUPABASE_URL
  delete childEnv.SUPABASE_PUBLISHABLE_KEY
  delete childEnv.SUPABASE_ANON_KEY
  delete childEnv.SUPABASE_SERVICE_ROLE_KEY

  const result = validateEnvironment(childEnv)

  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /SUPABASE_URL is required/)
  assert.match(result.stderr, /SUPABASE_PUBLISHABLE_KEY or SUPABASE_ANON_KEY is required/)
  assert.match(result.stderr, /SUPABASE_SERVICE_ROLE_KEY must be configured/)
  assert.equal(result.stderr.includes('sb_publishable_unit_test_key'), false)
})

test('rejects insecure remote project URLs but accepts local URLs with a legacy anon key', () => {
  const insecureEnv = {
    ...process.env,
    SUPABASE_URL: 'http://remote-project.example',
    SUPABASE_PUBLISHABLE_KEY: 'test-public-key',
  }
  const insecureResult = validateEnvironment(insecureEnv)
  assert.notEqual(insecureResult.status, 0)
  assert.match(insecureResult.stderr, /HTTPS project URL or a local HTTP URL/)
  assert.equal(insecureResult.stderr.includes('remote-project.example'), false)

  const localEnv = {
    ...process.env,
    SUPABASE_URL: 'http://127.0.0.1:54321',
    SUPABASE_ANON_KEY: 'legacy-anon-test-key',
  }
  delete localEnv.SUPABASE_PUBLISHABLE_KEY
  const localResult = validateEnvironment(localEnv)
  assert.equal(localResult.status, 0, localResult.stderr)
})
