import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPublicStatsService } from '../src/services/api/publicStatsService.js'

test('active-user count requests the public aggregate endpoint with cancellation', async () => {
  const calls = []
  const service = createPublicStatsService({
    get(path, options) {
      calls.push({ path, options })
      return Promise.resolve({ count: 37 })
    },
  })
  const signal = new AbortController().signal

  assert.deepEqual(await service.getActiveUserCount({ signal }), { count: 37 })
  assert.deepEqual(calls, [
    { path: 'stats/active-users', options: { signal } },
  ])
})
