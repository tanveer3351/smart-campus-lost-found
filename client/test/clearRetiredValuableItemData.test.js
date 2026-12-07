import assert from 'node:assert/strict'
import { test } from 'node:test'
import clearRetiredValuableItemData from '../src/utils/clearRetiredValuableItemData.js'

test('removes only the retired Valuable Items local-storage entry', () => {
  const values = new Map([
    ['smartCampusValuableItems:IT65858595', '[{"name":"old item"}]'],
    ['unrelated-setting', 'keep'],
  ])
  const browserWindow = {
    localStorage: {
      removeItem(key) {
        values.delete(key)
      },
    },
  }

  assert.equal(clearRetiredValuableItemData(browserWindow), true)
  assert.equal(values.has('smartCampusValuableItems:IT65858595'), false)
  assert.equal(values.get('unrelated-setting'), 'keep')
})
