import { API_BASE_URL, normalizeApiBaseUrl } from '../../config/api.js'
import {
  ApiError,
  getHttpErrorCode,
  getSafeHttpErrorMessage,
} from './apiError.js'
import { getAccessToken } from './tokenProvider.js'

const SUPPORTED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])

function isFormData(body) {
  return typeof FormData !== 'undefined' && body instanceof FormData
}

function appendQueryParams(url, query) {
  if (query === undefined || query === null) {
    return
  }

  const entries =
    query instanceof URLSearchParams
      ? query.entries()
      : Object.entries(query)

  for (const [key, value] of entries) {
    if (value === undefined || value === null) {
      continue
    }

    const values = Array.isArray(value) ? value : [value]
    for (const entry of values) {
      if (entry === undefined || entry === null) {
        continue
      }
      if (typeof entry === 'object') {
        throw new TypeError(`Query parameter "${key}" must be a scalar value.`)
      }
      url.searchParams.append(key, String(entry))
    }
  }
}

function createRequestUrl(baseUrl, path, query) {
  if (typeof path !== 'string' || path.trim().length === 0) {
    throw new TypeError('An API path is required.')
  }

  const base = new URL(baseUrl)
  const basePath = base.pathname.replace(/\/+$/, '')
  const requestUrl = new URL(
    `${baseUrl}/${path.trim().replace(/^\/+/, '')}`,
  )

  if (
    requestUrl.origin !== base.origin ||
    !requestUrl.pathname.startsWith(`${basePath}/`)
  ) {
    throw new TypeError('API paths must remain within the configured API base URL.')
  }

  appendQueryParams(requestUrl, query)
  return requestUrl
}

function isValidAccessToken(token) {
  return (
    typeof token === 'string' &&
    token.length > 0 &&
    token.trim() === token &&
    !/\s/.test(token)
  )
}

async function readResponseBody(response) {
  if (response.status === 204 || response.status === 205) {
    return { body: null, empty: true, malformed: false }
  }

  const text = await response.text()
  if (text.trim().length === 0) {
    return { body: null, empty: true, malformed: false }
  }

  try {
    return { body: JSON.parse(text), empty: false, malformed: false }
  } catch {
    return { body: null, empty: false, malformed: true }
  }
}

async function parseResponse(response, signal) {
  let parsed
  try {
    parsed = await readResponseBody(response)
  } catch (error) {
    if (signal?.aborted || error?.name === 'AbortError') {
      throw new ApiError('The request was cancelled.', {
        code: 'REQUEST_ABORTED',
      })
    }
    throw new ApiError('The response could not be read.', {
      status: response.status,
      code: 'INVALID_RESPONSE',
    })
  }

  if (!response.ok) {
    throw new ApiError(
      getSafeHttpErrorMessage(
        response.status,
        parsed.malformed ? null : parsed.body,
      ),
      {
        status: response.status,
        code: getHttpErrorCode(response.status),
      },
    )
  }

  if (parsed.malformed) {
    throw new ApiError('The server returned an invalid response.', {
      status: response.status,
      code: 'INVALID_RESPONSE',
    })
  }

  const body = parsed.body
  if (body && typeof body === 'object' && body.success === false) {
    throw new ApiError(getSafeHttpErrorMessage(response.status, body), {
      status: response.status,
      code: 'API_ERROR',
    })
  }

  if (
    body &&
    typeof body === 'object' &&
    body.success === true &&
    Object.hasOwn(body, 'data')
  ) {
    return body.data
  }

  return body
}

export function createApiClient({
  baseUrl = API_BASE_URL,
  fetchImpl = globalThis.fetch,
  tokenProvider = getAccessToken,
} = {}) {
  const normalizedBaseUrl = normalizeApiBaseUrl(baseUrl)

  if (typeof fetchImpl !== 'function') {
    throw new TypeError('A Fetch API implementation is required.')
  }
  if (typeof tokenProvider !== 'function') {
    throw new TypeError('The access token provider must be a function.')
  }

  async function request(method, path, options = {}) {
    const normalizedMethod = method.toUpperCase()
    if (!SUPPORTED_METHODS.has(normalizedMethod)) {
      throw new TypeError(`Unsupported API method: ${method}.`)
    }

    const url = createRequestUrl(normalizedBaseUrl, path, options.query)
    const headers = new Headers({ Accept: 'application/json' })
    let requestBody

    if (options.body !== undefined) {
      if (isFormData(options.body)) {
        requestBody = options.body
      } else {
        headers.set('Content-Type', 'application/json')
        requestBody = JSON.stringify(options.body)
      }
    }

    if (options.auth === true) {
      let accessToken
      try {
        accessToken = await tokenProvider()
      } catch {
        throw new ApiError('The access token is currently unavailable.', {
          code: 'TOKEN_PROVIDER_ERROR',
        })
      }

      if (!isValidAccessToken(accessToken)) {
        throw new ApiError('Authentication is required for this request.', {
          status: 401,
          code: 'UNAUTHENTICATED',
        })
      }

      headers.set('Authorization', `Bearer ${accessToken}`)
    }

    let response
    try {
      response = await fetchImpl(url, {
        method: normalizedMethod,
        headers,
        ...(requestBody === undefined ? {} : { body: requestBody }),
        ...(options.signal ? { signal: options.signal } : {}),
      })
    } catch (error) {
      if (options.signal?.aborted || error?.name === 'AbortError') {
        throw new ApiError('The request was cancelled.', {
          code: 'REQUEST_ABORTED',
        })
      }
      throw new ApiError('Unable to reach the server. Check your connection and try again.', {
        code: 'NETWORK_ERROR',
      })
    }

    return parseResponse(response, options.signal)
  }

  return Object.freeze({
    request,
    get: (path, options) => request('GET', path, options),
    post: (path, body, options) => request('POST', path, { ...options, body }),
    put: (path, body, options) => request('PUT', path, { ...options, body }),
    patch: (path, body, options) => request('PATCH', path, { ...options, body }),
    delete: (path, options) => request('DELETE', path, options),
  })
}

export const apiClient = createApiClient()
