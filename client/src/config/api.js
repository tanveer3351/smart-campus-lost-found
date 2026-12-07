const DEFAULT_API_BASE_URL = 'http://localhost:3000/api/v1'

export function normalizeApiBaseUrl(value) {
  const configuredValue = value ?? DEFAULT_API_BASE_URL

  if (typeof configuredValue !== 'string' || configuredValue.trim().length === 0) {
    throw new TypeError('VITE_API_BASE_URL must be an absolute HTTP(S) URL.')
  }

  let url
  try {
    url = new URL(configuredValue.trim())
  } catch {
    throw new TypeError('VITE_API_BASE_URL must be an absolute HTTP(S) URL.')
  }

  const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.protocol === 'http:' && !isLocalHost)
  ) {
    throw new TypeError(
      'VITE_API_BASE_URL must use HTTPS, except for local development URLs.',
    )
  }

  const pathname = url.pathname.replace(/\/+$/, '')
  return `${url.origin}${pathname}`
}

export const API_BASE_URL = normalizeApiBaseUrl(
  import.meta.env?.VITE_API_BASE_URL,
)
