import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getAdminRouteDecision,
  getAuthenticationRouteDecision,
  getDashboardPathForRole,
  getSafeReturnState,
  getSafeReturnTo,
} from '../src/routes/routeGuardUtils.js'

test('authentication guard waits for restoration and distinguishes signed-out users', () => {
  assert.equal(
    getAuthenticationRouteDecision({ status: 'loading', authenticated: false }),
    'loading',
  )
  assert.equal(
    getAuthenticationRouteDecision({
      status: 'unauthenticated',
      authenticated: false,
    }),
    'login',
  )
  assert.equal(
    getAuthenticationRouteDecision({
      status: 'authenticated',
      authenticated: true,
    }),
    'allow',
  )
})

test('admin guard requires a loaded backend profile with the admin role', () => {
  const base = { status: 'authenticated', authenticated: true }
  assert.equal(
    getAdminRouteDecision({ ...base, status: 'loading' }),
    'loading-auth',
  )
  assert.equal(
    getAdminRouteDecision({ status: 'unauthenticated', authenticated: false }),
    'login',
  )
  assert.equal(
    getAdminRouteDecision({ ...base, profileLoading: true }),
    'loading-profile',
  )
  assert.equal(
    getAdminRouteDecision({ ...base, profile: null, profileLoading: false }),
    'profile-unavailable',
  )
  assert.equal(
    getAdminRouteDecision({
      ...base,
      profile: { role: 'admin' },
      profileLoading: false,
      error: new Error('profile request failed'),
    }),
    'profile-unavailable',
  )
  assert.equal(
    getAdminRouteDecision({
      ...base,
      profile: { role: 'user' },
      profileLoading: false,
      error: null,
    }),
    'denied',
  )
  assert.equal(
    getAdminRouteDecision({
      ...base,
      profile: { role: 'admin' },
      profileLoading: false,
      error: null,
    }),
    'allow',
  )
  assert.equal(
    getAdminRouteDecision({
      ...base,
      user: { user_metadata: { role: 'admin' } },
      profile: null,
      profileLoading: false,
      error: null,
    }),
    'profile-unavailable',
  )
})

test('return destinations remain same-origin and cannot loop through auth pages', () => {
  assert.equal(getSafeReturnTo(undefined, '/'), '/')
  assert.equal(
    getSafeReturnTo({ pathname: '/my-claims', search: '?page=2', hash: '#list' }),
    '/my-claims?page=2#list',
  )
  assert.equal(getSafeReturnTo('https://attacker.example', '/user-dashboard'), '/user-dashboard')
  assert.equal(getSafeReturnTo('//attacker.example', '/user-dashboard'), '/user-dashboard')
  assert.equal(getSafeReturnTo('/\\attacker.example', '/user-dashboard'), '/user-dashboard')
  assert.equal(getSafeReturnTo('/login', '/user-dashboard'), '/user-dashboard')
  assert.equal(getSafeReturnTo('/LOGIN/', '/user-dashboard'), '/user-dashboard')
  assert.equal(getSafeReturnTo('/%6cogin', '/user-dashboard'), '/user-dashboard')
  assert.equal(getSafeReturnTo('/register', '/user-dashboard'), '/user-dashboard')
  assert.equal(getSafeReturnTo('/report-item', '/'), '/report-item')
  assert.equal(
    getSafeReturnTo('/found-item-details?item=approved-id', '/'),
    '/found-item-details?item=approved-id',
  )
})

test('safe return navigation preserves the destination route state through login', () => {
  const state = {
    relatedLostReportId: '30000000-0000-4000-8000-000000000001',
  }

  assert.equal(getSafeReturnState({ pathname: '/report-found-item', state }), state)
  assert.equal(getSafeReturnState('/report-found-item'), undefined)
})

test('dashboard destinations are selected only from a verified application role', () => {
  assert.equal(getDashboardPathForRole('user'), '/user-dashboard')
  assert.equal(getDashboardPathForRole('admin'), '/admin-dashboard')
  assert.equal(getDashboardPathForRole('untrusted-admin'), null)
  assert.equal(getDashboardPathForRole(null), null)
})
