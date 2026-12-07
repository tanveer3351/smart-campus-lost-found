import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchRecentReport } from '../src/utils/recentReports.js'

test('recent reports request only the newest three and preserve available rows', async () => {
  const items = [{ id: 'one' }, { id: 'two' }]
  const signal = new AbortController().signal
  let actualRequest
  const result = await fetchRecentReport(
    async (query, options) => {
      actualRequest = { query, options }
      return { items }
    },
    'lost',
    { signal },
  )

  assert.deepEqual(actualRequest, {
    query: { type: 'lost', limit: 3 },
    options: { signal },
  })
  assert.deepEqual(result, { items, error: null })
})

test('recent reports preserve empty results for a genuine empty state', async () => {
  const result = await fetchRecentReport(async () => ({ items: [] }), 'found')

  assert.deepEqual(result, { items: [], error: null })
})

test('recent lost and found failures are independently recoverable', async () => {
  const lost = await fetchRecentReport(
    async () => {
      throw new Error('database details should not reach the page')
    },
    'lost',
  )
  const found = await fetchRecentReport(
    async () => ({ items: [{ id: 'found-report' }] }),
    'found',
  )

  assert.deepEqual(lost, {
    items: [],
    error: 'Recent lost reports could not be loaded. Please try again.',
  })
  assert.deepEqual(found, {
    items: [{ id: 'found-report' }],
    error: null,
  })
})
