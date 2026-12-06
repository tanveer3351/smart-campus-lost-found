import { apiClient } from './apiClient.js'

export function createAdminApiService(client = apiClient) {
  return {
    checkAdminAccess({ signal } = {}) {
      return client.get('admin/access-check', { auth: true, signal })
    },
    listAdminClaims(query, { signal } = {}) {
      return client.get('admin/claims', { auth: true, signal, query })
    },
    reviewAdminClaim(claimId, body, { signal } = {}) {
      return client.patch(
        `admin/claims/${encodeURIComponent(claimId)}/review`,
        body,
        { auth: true, signal },
      )
    },
    completeItemRecovery(claimId, { signal } = {}) {
      return client.post(
        `admin/claims/${encodeURIComponent(claimId)}/complete-recovery`,
        {},
        { auth: true, signal },
      )
    },
    listAdminReports(query, { signal } = {}) {
      return client.get('admin/reports', { auth: true, signal, query })
    },
    getAdminReport(itemId, { signal } = {}) {
      return client.get(
        `admin/reports/${encodeURIComponent(itemId)}`,
        { auth: true, signal },
      )
    },
    moderateAdminReport(itemId, body, { signal } = {}) {
      return client.post(
        `admin/reports/${encodeURIComponent(itemId)}/moderate`,
        body,
        { auth: true, signal },
      )
    },
    listAdminActivity(query, { signal } = {}) {
      return client.get('admin/activity', { auth: true, signal, query })
    },
  }
}

export const {
  checkAdminAccess,
  completeItemRecovery,
  getAdminReport,
  listAdminActivity,
  listAdminClaims,
  listAdminReports,
  moderateAdminReport,
  reviewAdminClaim,
} = createAdminApiService()
