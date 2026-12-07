import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createItemsApiService } from '../src/services/api/itemsService.js'

test('lists and retrieves item reports with query and cancellation options', async () => {
  const calls = []
  const client = {
    get(path, options) {
      calls.push({ path, options })
      return Promise.resolve({ items: [] })
    },
  }
  const service = createItemsApiService(client)
  const controller = new AbortController()

  await service.listItems(
    { type: 'lost', page: 2, limit: 12, keyword: 'phone' },
    { signal: controller.signal },
  )
  await service.getItem('item/id', { signal: controller.signal })

  assert.deepEqual(calls, [
    {
      path: 'items',
      options: {
        query: { type: 'lost', page: 2, limit: 12, keyword: 'phone' },
        signal: controller.signal,
      },
    },
    {
      path: 'items/item%2Fid',
      options: { signal: controller.signal },
    },
  ])
})

test('lists and retrieves the authenticated user reports and sends partial edits', async () => {
  const calls = []
  const client = {
    get(path, options) {
      calls.push({ method: 'GET', path, options })
      return Promise.resolve({ items: [] })
    },
    patch(path, body, options) {
      calls.push({ method: 'PATCH', path, body, options })
      return Promise.resolve({ item: { id: 'report-id' } })
    },
  }
  const service = createItemsApiService(client)
  const controller = new AbortController()
  const patch = { title: 'Updated report' }

  await service.listMyItems(
    { type: 'lost', page: 2, limit: 12 },
    { signal: controller.signal },
  )
  await service.getMyItem('report/id', { signal: controller.signal })
  await service.updateItemReport('report/id', patch, {
    signal: controller.signal,
  })

  assert.deepEqual(calls, [
    {
      method: 'GET',
      path: 'items/mine',
      options: {
        auth: true,
        signal: controller.signal,
        query: { type: 'lost', page: 2, limit: 12 },
      },
    },
    {
      method: 'GET',
      path: 'items/mine/report%2Fid',
      options: { auth: true, signal: controller.signal },
    },
    {
      method: 'PATCH',
      path: 'items/report%2Fid',
      body: patch,
      options: { auth: true, signal: controller.signal },
    },
  ])
})

test('creates reports and manages photos with authenticated FormData requests', async () => {
  const calls = []
  const client = {
    post(path, body, options) {
      calls.push({ method: 'POST', path, body, options })
      return Promise.resolve({ item: { id: 'report-id' } })
    },
    put(path, body, options) {
      calls.push({ method: 'PUT', path, body, options })
      return Promise.resolve({ item: { id: 'report-id', photoUpdated: true } })
    },
    delete(path, options) {
      calls.push({ method: 'DELETE', path, options })
      return Promise.resolve({ item: { id: 'report-id', photoRemoved: true } })
    },
  }
  const service = createItemsApiService(client)
  const report = new FormData()
  report.append('title', 'Lost keys')
  const replacement = new FormData()
  replacement.append('photo', new Blob(['image']), 'photo.png')

  await service.createItemReport(report)
  await service.replaceItemPhoto('report-id', replacement)
  await service.removeItemPhoto('report-id')

  assert.deepEqual(
    calls.map(({ method, path, options }) => ({ method, path, options })),
    [
      { method: 'POST', path: 'items', options: { auth: true } },
      {
        method: 'PUT',
        path: 'items/report-id/photo',
        options: { auth: true },
      },
      {
        method: 'DELETE',
        path: 'items/report-id/photo',
        options: { auth: true },
      },
    ],
  )
  assert.equal(calls[0].body, report)
  assert.equal(calls[1].body, replacement)
  assert.equal(calls[2].body, undefined)
})

test('deduplicates report view tracking per page visit and supports authenticated details', async () => {
  const calls = []
  const client = {
    post(path, body, options) {
      calls.push({ path, body, options })
      return Promise.resolve({ item: { id: 'report-id', views: 1 } })
    },
  }
  const service = createItemsApiService(client)

  const firstVisit = service.recordItemView('report/id', 'visit-1')
  const duplicateVisit = service.recordItemView('report/id', 'visit-1')
  await Promise.all([firstVisit, duplicateVisit])
  await service.recordItemView('report/id', 'visit-2', {
    authenticated: true,
  })

  assert.equal(firstVisit, duplicateVisit)
  assert.deepEqual(calls, [
    {
      path: 'items/report%2Fid/views',
      body: undefined,
      options: {},
    },
    {
      path: 'items/report%2Fid/views',
      body: undefined,
      options: { auth: true },
    },
  ])
})

test('report view tracking failures remain visible to callers for graceful handling', async () => {
  const service = createItemsApiService({
    post() {
      return Promise.reject(new Error('Tracking unavailable'))
    },
  })

  await assert.rejects(
    service.recordItemView('report-id', 'visit-failure'),
    /Tracking unavailable/,
  )
})
