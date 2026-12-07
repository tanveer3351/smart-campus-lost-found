import assert from 'node:assert/strict'
import { test } from 'node:test'
import { logoutAndRedirect } from '../src/utils/dashboardLogout.js'

test('successful dashboard logout clears the session and returns to the public homepage', async () => {
  const calls = []

  await logoutAndRedirect({
    async logout() {
      calls.push('logout')
    },
    onNavigate() {
      calls.push('close-sidebar')
    },
    navigate(path, options) {
      calls.push({ path, options })
    },
  })

  assert.deepEqual(calls, [
    'logout',
    'close-sidebar',
    { path: '/', options: { replace: true } },
  ])
})

test('failed dashboard logout does not redirect away from the authenticated page', async () => {
  const navigate = () => {
    throw new Error('Navigation must not run when logout fails.')
  }

  await assert.rejects(
    logoutAndRedirect({
      async logout() {
        throw new Error('Logout failed.')
      },
      navigate,
    }),
    /Logout failed/,
  )
})
