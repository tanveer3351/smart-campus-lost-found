import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toItemViewModel } from '../src/components/items/itemPresentation.js'

test('maps public item data into the listing and detail presentation', () => {
  const item = toItemViewModel(
    {
      id: 'report-id',
      reportType: 'lost',
      title: 'Blue keys',
      description: 'A blue keyring.',
      keywords: ['blue', 'keys'],
      category: { name: 'Keys' },
      location: 'Library',
      occurrenceDate: '2026-12-05',
      timeRange: 'Morning',
      status: 'pending',
      views: 14,
      photoUrl: 'https://storage.example.test/signed-photo',
    },
    1,
  )

  assert.equal(item.imageClass, 'img-2 item-api-image')
  assert.equal(item.status, 'Pending')
  assert.equal(item.statusClass, 'is-pending')
  assert.equal(item.cardStatusClass, 'pending-flag')
  assert.deepEqual(item.keywords, ['blue', 'keys'])
  assert.equal(item.category, 'Keys')
  assert.equal(item.photoUrl, 'https://storage.example.test/signed-photo')
  assert.equal(item.views, 14)
})

test('does not present hidden found-item clues in listing or detail data', () => {
  const item = toItemViewModel({
    id: 'found-id',
    reportType: 'found',
    title: 'Black wallet',
    description: null,
    keywords: [],
    category: { name: 'Accessories' },
    location: 'Cafeteria',
    occurrenceDate: '2026-12-05',
    status: 'unclaimed',
  })

  assert.equal(item.description, 'Description hidden for security')
  assert.match(item.detailDescription, /withheld identifying details/)
  assert.equal(item.cardStatusClass, 'unclaimed-flag')
  assert.equal(item.photoUrl, null)
})

test('owner report presentation reveals its own found description and review status', () => {
  const item = toItemViewModel(
    {
      id: 'my-found-id',
      reportType: 'found',
      title: 'Black wallet',
      description: 'Owner-only identifying detail.',
      keywords: ['wallet'],
      category: { name: 'Accessories' },
      location: 'Cafeteria',
      occurrenceDate: '2026-12-05',
      createdAt: '2026-12-06T10:00:00.000Z',
      status: 'unclaimed',
      moderationStatus: 'in_review',
    },
    0,
    { isOwner: true },
  )

  assert.equal(item.description, 'Owner-only identifying detail.')
  assert.equal(item.detailDescription, 'Owner-only identifying detail.')
  assert.equal(item.moderationStatus, 'In Review')
  assert.equal(item.submissionDate, new Date('2026-12-06T10:00:00.000Z').toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }))
})
