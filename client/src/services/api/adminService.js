import { apiClient } from './apiClient.js'

export function checkAdminAccess({ signal } = {}) {
  return apiClient.get('admin/access-check', { auth: true, signal })
}
