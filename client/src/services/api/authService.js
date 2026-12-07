import { apiClient } from './apiClient.js'

export function createAuthApiService(client = apiClient) {
  return {
    getCurrentUser({ signal } = {}) {
      return client.get('auth/me', { auth: true, signal })
    },
  }
}

export const { getCurrentUser } = createAuthApiService()
