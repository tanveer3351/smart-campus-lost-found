import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getPublicHeaderControls,
  getPublicNavigationItems,
} from '../src/utils/publicNavigation.js'

test('guest navigation contains only shared public destinations', () => {
  const items = getPublicNavigationItems(null)

  assert.deepEqual(
    items.map(({ label, to }) => ({ label, to })),
    [
      { label: 'Home', to: '/' },
      { label: 'Lost Items', to: '/lost-items' },
      { label: 'Found Items', to: '/found-items' },
      { label: 'About Us', to: '/about-us' },
    ],
  )
})

test('guest controls show reporting but hide notifications and the account dropdown', () => {
  assert.deepEqual(
    getPublicHeaderControls({ authenticated: false, role: 'admin' }),
    {
      showReportAction: true,
      showNotifications: false,
      showAccountMenu: false,
      dashboardPath: null,
    },
  )
})

test('verified users and administrators get role-aware AI dashboard navigation', () => {
  const userItems = getPublicNavigationItems('user')
  const adminItems = getPublicNavigationItems('admin')
  const userMatches = userItems[userItems.length - 1]
  const adminMatches = adminItems[adminItems.length - 1]

  assert.equal(userMatches.label, 'AI Potential Matches')
  assert.equal(userMatches.to, '/user-dashboard')
  assert.equal(adminMatches.label, 'AI Potential Matches')
  assert.equal(adminMatches.to, '/admin-dashboard')
  assert.equal(userMatches.isCurrent('/user-dashboard'), true)
  assert.equal(adminMatches.isCurrent('/admin-dashboard'), true)
  assert.equal(
    getPublicHeaderControls({ authenticated: true, role: 'user' }).dashboardPath,
    '/user-dashboard',
  )
  assert.equal(
    getPublicHeaderControls({ authenticated: true, role: 'admin' }).dashboardPath,
    '/admin-dashboard',
  )
  assert.deepEqual(
    adminItems.slice(0, 4).map(({ label }) => label),
    ['Home', 'Lost Items', 'Found Items', 'About Us'],
  )
  assert.equal(getPublicNavigationItems('client-admin').length, 4)
})
