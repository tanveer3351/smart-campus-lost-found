import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getReportSubmissionMessage } from '../src/utils/reportSubmissionMessage.js'

test('report submission feedback reflects the backend moderation status', () => {
  assert.equal(
    getReportSubmissionMessage('approved'),
    'Your report has been approved and is now publicly visible.',
  )
  assert.equal(
    getReportSubmissionMessage('pending'),
    'Your report has been submitted for review. It will appear publicly after approval.',
  )
})

test('unknown moderation status does not claim approval or review state', () => {
  assert.match(
    getReportSubmissionMessage(undefined),
    /moderation status could not be confirmed/i,
  )
})
