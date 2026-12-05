import { apiClient } from './apiClient.js'

export function getCurrentUser({ signal } = {}) {
  return apiClient.get('auth/me', { auth: true, signal })
}
