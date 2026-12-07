import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  formatActivityAction,
  formatActivityStatus,
  getActivityCategorySummary,
  getActivityDetailRows,
  getActivityStatusTone,
} from '../src/utils/adminActivityPresentation.js'

test('presents audit actions and statuses in plain language', () => {
  assert.equal(formatActivityAction('report_approved'), 'Report approved')
  assert.equal(formatActivityAction('recovery_completed'), 'Item recovery completed')
  assert.equal(formatActivityStatus('needs_information'), 'More information needed')
  assert.equal(getActivityStatusTone('approved'), 'positive')
  assert.equal(getActivityStatusTone('pending'), 'attention')
})

test('summarizes approval decisions and status changes without exposing raw metadata', () => {
  assert.deepEqual(
    getActivityDetailRows({
      decision: 'approve',
      automatic: true,
      from_moderation_status: 'pending',
      to_moderation_status: 'approved',
      item_id: '52000000-0000-4000-8000-000000000001',
    }),
    [
      { label: 'Decision', value: 'Approved', tone: 'positive' },
      { label: 'Report status', from: 'pending', to: 'approved' },
      { label: 'Processing', value: 'Automatic', tone: 'neutral' },
    ],
  )
})

test('ignores unknown raw audit fields and malformed details', () => {
  assert.deepEqual(getActivityDetailRows({ item_id: 'private-id', raw_payload: { value: 1 } }), [])
  assert.deepEqual(getActivityDetailRows(['not', 'an', 'object']), [])
})

test('shows category names and activation states in activity records', () => {
  assert.deepEqual(
    getActivityCategorySummary(
      { name: 'Books', previous_active: true, is_active: false },
      'category_deactivated',
    ),
    { name: 'Books', isActive: false },
  )
  assert.deepEqual(
    getActivityCategorySummary({ name: 'Bags', is_active: true }, 'category_created'),
    { name: 'Bags', isActive: true },
  )
  assert.equal(
    formatActivityAction('category_updated', {
      previous_active: false,
      is_active: true,
    }),
    'Category activated',
  )
})
