import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getDashboardAccessPresentation,
  getDashboardProfilePresentation,
} from '../src/utils/dashboardProfile.js'

test('dashboard access only loads while profile verification is pending', () => {
  assert.deepEqual(
    getDashboardAccessPresentation({
      authenticated: true,
      profileLoading: true,
    }),
    { status: 'loading', message: 'Verifying account access...' },
  )

  assert.deepEqual(
    getDashboardAccessPresentation({
      authenticated: true,
      profileLoading: false,
    }),
    {
      status: 'error',
      message: 'We could not verify your account access.',
    },
  )
})

test('verified database roles map to the matching dashboard destination', () => {
  assert.deepEqual(
    getDashboardAccessPresentation({
      authenticated: true,
      profileLoading: true,
      profile: { role: 'user' },
    }),
    { status: 'ready', dashboardPath: '/user-dashboard' },
  )
  assert.deepEqual(
    getDashboardAccessPresentation({
      authenticated: true,
      profile: { role: 'admin' },
    }),
    { status: 'ready', dashboardPath: '/admin-dashboard' },
  )
})

test('profile verification failures expose a recoverable error state', () => {
  assert.deepEqual(
    getDashboardAccessPresentation({
      authenticated: true,
      profile: { role: 'admin' },
      error: 'Your account profile was not found.',
    }),
    {
      status: 'error',
      message: 'We could not verify your account access.',
    },
  )
})

test('account presentation uses the authenticated profile name, email, and initials', () => {
  const presentation = getDashboardProfilePresentation({
    user: { email: 'alex.rivera@campus.example' },
    profile: { fullName: 'Alex Rivera' },
  })

  assert.equal(presentation.name, 'Alex Rivera')
  assert.equal(presentation.email, 'alex.rivera@campus.example')
  assert.equal(presentation.initials, 'AR')
})

test('administrator account presentation uses the same database profile identity', () => {
  const presentation = getDashboardProfilePresentation({
    user: { email: 'admin@campus.example' },
    profile: { fullName: 'Campus Administrator', role: 'admin' },
  })

  assert.equal(presentation.name, 'Campus Administrator')
  assert.equal(presentation.email, 'admin@campus.example')
  assert.equal(presentation.initials, 'CA')
})
