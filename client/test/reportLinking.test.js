import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getRelatedLostReportId } from '../src/utils/reportLinking.js'

test('reads the lost report ID passed through found-report navigation state', () => {
  const reportId = '30000000-0000-4000-8000-000000000001'

  assert.equal(
    getRelatedLostReportId({ relatedLostReportId: reportId }),
    reportId,
  )
  assert.equal(getRelatedLostReportId(null), null)
  assert.equal(getRelatedLostReportId({}), null)
})
