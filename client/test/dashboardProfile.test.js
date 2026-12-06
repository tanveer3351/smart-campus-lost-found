import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getDashboardProfilePresentation } from '../src/utils/dashboardProfile.js'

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
