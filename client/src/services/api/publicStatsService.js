import { apiClient } from './apiClient.js'

export function createPublicStatsService(client = apiClient) {
  return {
    getActiveUserCount({ signal } = {}) {
      return client.get('stats/active-users', { signal })
    },
  }
}

export const { getActiveUserCount } = createPublicStatsService()
