let accessTokenProvider = null

export function setAccessTokenProvider(provider) {
  if (provider !== null && typeof provider !== 'function') {
    throw new TypeError('The access token provider must be a function or null.')
  }

  accessTokenProvider = provider
}

export async function getAccessToken() {
  return accessTokenProvider ? accessTokenProvider() : null
}
