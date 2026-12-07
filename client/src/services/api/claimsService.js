import { apiClient } from './apiClient.js'

function authenticatedOptions(signal) {
  return signal ? { auth: true, signal } : { auth: true }
}

export function createClaimsApiService(client = apiClient) {
  return {
    getMyClaimSummary({ signal } = {}) {
      return client.get('claims/mine/summary', authenticatedOptions(signal))
    },
    listMyClaims(query, { signal } = {}) {
      return client.get('claims/mine', {
        ...authenticatedOptions(signal),
        query,
      })
    },
    submitClaim(body, { signal } = {}) {
      return client.post('claims', body, authenticatedOptions(signal))
    },
    respondToClaim(claimId, body, { signal } = {}) {
      return client.patch(
        `claims/${encodeURIComponent(claimId)}/respond`,
        body,
        authenticatedOptions(signal),
      )
    },
    withdrawClaim(claimId, { signal } = {}) {
      return client.delete(`claims/${encodeURIComponent(claimId)}`, {
        ...authenticatedOptions(signal),
      })
    },
  }
}

export const {
  getMyClaimSummary,
  listMyClaims,
  respondToClaim,
  submitClaim,
  withdrawClaim,
} = createClaimsApiService()
