import assert from 'node:assert/strict'
import { test } from 'node:test'
import { API_BASE_URL, normalizeApiBaseUrl } from '../src/config/api.js'
import { ApiError } from '../src/services/api/apiError.js'
import { createApiClient } from '../src/services/api/apiClient.js'
import { setAccessTokenProvider } from '../src/services/api/tokenProvider.js'

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function successEnvelope(data) {
  return { success: true, message: 'Request completed.', data }
}

test('uses a safe development default and validates configured API base URLs', () => {
  assert.equal(API_BASE_URL, 'http://localhost:3000/api/v1')
  assert.equal(
    normalizeApiBaseUrl('https://api.example.test/v1/'),
    'https://api.example.test/v1',
  )
  assert.equal(
    normalizeApiBaseUrl('http://127.0.0.1:5000/api/v1'),
    'http://127.0.0.1:5000/api/v1',
  )

  for (const invalidUrl of [
    '',
    'not-a-url',
    'http://api.example.test',
    'https://user:password@api.example.test',
    'https://api.example.test?key=value',
    'https://api.example.test#fragment',
  ]) {
    assert.throws(() => normalizeApiBaseUrl(invalidUrl), TypeError)
  }
})

test('unwraps successful GET responses and serializes query parameters', async () => {
  let requestedUrl
  let requestInit
  const client = createApiClient({
    fetchImpl: async (url, init) => {
      requestedUrl = new URL(url)
      requestInit = init
      return jsonResponse(successEnvelope({ status: 'ok' }))
    },
  })

  const data = await client.get('/health', {
    query: { search: 'lost item', status: ['lost', 'found'], ignored: null },
  })

  assert.deepEqual(data, { status: 'ok' })
  assert.equal(requestedUrl.pathname, '/api/v1/health')
  assert.equal(requestedUrl.searchParams.get('search'), 'lost item')
  assert.deepEqual(requestedUrl.searchParams.getAll('status'), ['lost', 'found'])
  assert.equal(requestedUrl.searchParams.has('ignored'), false)
  assert.equal(requestInit.method, 'GET')
  assert.equal(requestInit.headers.get('Accept'), 'application/json')
  await assert.rejects(
    client.get('../../outside-api'),
    (error) => error instanceof TypeError,
  )
})

test('supports JSON bodies and all documented HTTP methods', async () => {
  const requests = []
  const client = createApiClient({
    fetchImpl: async (url, init) => {
      requests.push({ init, url })
      return jsonResponse(successEnvelope({ saved: true }))
    },
  })

  await client.post('items', { name: 'Keys' })
  await client.put('items/1', { name: 'Updated keys' })
  await client.patch('items/1', { status: 'found' })
  await client.delete('items/1')

  assert.deepEqual(
    requests.map(({ init }) => init.method),
    ['POST', 'PUT', 'PATCH', 'DELETE'],
  )
  assert.deepEqual(JSON.parse(requests[0].init.body), { name: 'Keys' })
  assert.equal(requests[0].init.headers.get('Content-Type'), 'application/json')
  assert.equal(requests[3].init.body, undefined)
})

test('sends FormData without setting a multipart Content-Type header', async () => {
  let requestInit
  const client = createApiClient({
    fetchImpl: async (_url, init) => {
      requestInit = init
      return jsonResponse(successEnvelope({ uploaded: true }))
    },
  })
  const formData = new FormData()
  formData.append('description', 'Found keys')

  await client.post('items', formData)

  assert.equal(requestInit.body, formData)
  assert.equal(requestInit.headers.has('Content-Type'), false)
})

test('attaches a registered token only to requests that require authentication', async () => {
  const authorizations = []
  const fetchImpl = async (_url, init) => {
    authorizations.push(init.headers.get('Authorization'))
    return jsonResponse(successEnvelope({ authenticated: true }))
  }

  setAccessTokenProvider(async () => 'registered-access-token')
  try {
    const client = createApiClient({ fetchImpl })
    await client.get('health')
    await client.get('auth/me', { auth: true })
  } finally {
    setAccessTokenProvider(null)
  }

  assert.deepEqual(authorizations, [null, 'Bearer registered-access-token'])
})

test('fails protected requests clearly when no valid token is available', async () => {
  let fetchCalls = 0
  const client = createApiClient({
    fetchImpl: async () => {
      fetchCalls += 1
      return jsonResponse(successEnvelope({}))
    },
    tokenProvider: async () => null,
  })

  await assert.rejects(client.get('auth/me', { auth: true }), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 401)
    assert.equal(error.code, 'UNAUTHENTICATED')
    return true
  })
  assert.equal(fetchCalls, 0)

  for (const invalidToken of ['', ' token ', 'two words', 42]) {
    const invalidClient = createApiClient({
      fetchImpl: async () => {
        fetchCalls += 1
        return jsonResponse(successEnvelope({}))
      },
      tokenProvider: async () => invalidToken,
    })
    await assert.rejects(
      invalidClient.get('auth/me', { auth: true }),
      (error) => error.code === 'UNAUTHENTICATED',
    )
  }
  assert.equal(fetchCalls, 0)
})

test('converts backend HTTP errors to safe, consistent ApiError instances', async (t) => {
  const cases = [
    [400, 'BAD_REQUEST'],
    [401, 'UNAUTHENTICATED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'VALIDATION_ERROR'],
    [429, 'RATE_LIMITED'],
  ]

  for (const [status, code] of cases) {
    await t.test(`${status} maps to ${code}`, async () => {
      const client = createApiClient({
        fetchImpl: async () =>
          jsonResponse({ success: false, message: `Safe ${status} message` }, status),
      })

      await assert.rejects(client.get('health'), (error) => {
        assert.ok(error instanceof ApiError)
        assert.equal(error.status, status)
        assert.equal(error.code, code)
        assert.equal(error.message, `Safe ${status} message`)
        return true
      })
    })
  }

  const serverErrorClient = createApiClient({
    fetchImpl: async () =>
      jsonResponse(
        {
          success: false,
          message: 'SECRET internal detail',
          details: 'SECRET stack trace',
        },
        500,
      ),
  })
  await assert.rejects(serverErrorClient.get('health'), (error) => {
    assert.equal(error.status, 500)
    assert.equal(error.code, 'SERVER_ERROR')
    assert.equal(error.message, 'The server could not complete the request.')
    assert.equal(error.message.includes('SECRET'), false)
    return true
  })
})

test('reports network and malformed response failures without exposing raw errors', async () => {
  const networkClient = createApiClient({
    fetchImpl: async () => {
      throw new Error('SECRET socket internals')
    },
  })
  await assert.rejects(networkClient.get('health'), (error) => {
    assert.equal(error.code, 'NETWORK_ERROR')
    assert.equal(error.message.includes('SECRET'), false)
    return true
  })

  const malformedClient = createApiClient({
    fetchImpl: async () => new Response('<html>SECRET upstream error</html>'),
  })
  await assert.rejects(malformedClient.get('health'), (error) => {
    assert.equal(error.code, 'INVALID_RESPONSE')
    assert.equal(error.message.includes('SECRET'), false)
    return true
  })
})

test('accepts empty success responses and preserves non-envelope JSON bodies', async () => {
  const emptyClient = createApiClient({
    fetchImpl: async () => new Response(null, { status: 204 }),
  })
  assert.equal(await emptyClient.delete('items/1'), null)

  const plainJsonClient = createApiClient({
    fetchImpl: async () => jsonResponse({ status: 'ok' }),
  })
  assert.deepEqual(await plainJsonClient.get('health'), { status: 'ok' })
})

test('normalizes aborted requests to a stable cancellation error', async () => {
  const client = createApiClient({
    fetchImpl: (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        const rejectAsAborted = () => {
          const error = new Error('Request aborted.')
          error.name = 'AbortError'
          reject(error)
        }

        if (signal.aborted) {
          rejectAsAborted()
        } else {
          signal.addEventListener('abort', rejectAsAborted, { once: true })
        }
      }),
  })
  const controller = new AbortController()
  const request = client.get('health', { signal: controller.signal })
  controller.abort()

  await assert.rejects(request, (error) => error.code === 'REQUEST_ABORTED')
})
