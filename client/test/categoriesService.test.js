import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCategoriesApiService } from '../src/services/api/categoriesService.js'

test('lists public and admin categories with the correct access options', async () => {
  const calls = []
  const service = createCategoriesApiService({
    get(path, options) {
      calls.push({ method: 'GET', path, options })
      return Promise.resolve({ categories: [] })
    },
  })
  const controller = new AbortController()

  await service.listCategories({ signal: controller.signal })
  await service.listAdminCategories({ signal: controller.signal })

  assert.deepEqual(calls, [
    {
      method: 'GET',
      path: 'categories',
      options: { signal: controller.signal },
    },
    {
      method: 'GET',
      path: 'admin/categories',
      options: { auth: true, signal: controller.signal },
    },
  ])
})

test('creates and updates admin categories without role or moderation fields', async () => {
  const calls = []
  const service = createCategoriesApiService({
    post(path, body, options) {
      calls.push({ method: 'POST', path, body, options })
      return Promise.resolve({ category: {} })
    },
    patch(path, body, options) {
      calls.push({ method: 'PATCH', path, body, options })
      return Promise.resolve({ category: {} })
    },
  })

  await service.createAdminCategory('Technology')
  await service.updateAdminCategory('category/id', {
    name: 'Technology',
    isActive: false,
  })

  assert.deepEqual(calls, [
    {
      method: 'POST',
      path: 'admin/categories',
      body: { name: 'Technology' },
      options: { auth: true },
    },
    {
      method: 'PATCH',
      path: 'admin/categories/category%2Fid',
      body: { name: 'Technology', isActive: false },
      options: { auth: true },
    },
  ])
})
