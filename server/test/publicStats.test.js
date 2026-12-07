import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPublicStatsController } from '../src/controllers/publicStats.controller.js'

function createResponse() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

test('active-user stats return only the count of registered user profiles', async () => {
  const calls = []
  const query = {
    select(columns, options) {
      calls.push({ operation: 'select', columns, options })
      return this
    },
    eq(column, value) {
      calls.push({ operation: 'eq', column, value })
      return Promise.resolve({ count: 37, error: null })
    },
  }
  const controller = createPublicStatsController({
    serviceRoleSupabaseClient: {
      from(table) {
        calls.push({ operation: 'from', table })
        return query
      },
    },
  })
  const response = createResponse()

  await controller.getActiveUserCount({}, response)

  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.body.data, { count: 37 })
  assert.deepEqual(calls, [
    { operation: 'from', table: 'profiles' },
    { operation: 'select', columns: 'id', options: { count: 'exact', head: true } },
    { operation: 'eq', column: 'role', value: 'user' },
  ])
})

test('active-user stats return a safe service error on database failure', async () => {
  const loggedErrors = []
  const controller = createPublicStatsController({
    logger: {
      error(...args) {
        loggedErrors.push(args)
      },
    },
    serviceRoleSupabaseClient: {
      from() {
        return {
          select() {
            return {
              eq() {
                return Promise.resolve({
                  count: null,
                  status: 403,
                  error: {
                    code: '42501',
                    message: 'private database diagnostic',
                  },
                })
              },
            }
          },
        }
      },
    },
  })
  const response = createResponse()

  await controller.getActiveUserCount({}, response)

  assert.equal(response.statusCode, 503)
  assert.equal(response.body.success, false)
  assert.doesNotMatch(JSON.stringify(response.body), /private database diagnostic/)
  assert.deepEqual(loggedErrors, [
    [
      'Active-user statistics query failed',
      { reason: 'database_error', status: 403, code: '42501' },
    ],
  ])
})
