import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import { test } from 'node:test'
import createCategoriesRoutes from '../src/routes/categories.routes.js'

const adminId = '10000000-0000-4000-8000-000000000001'
const userId = '10000000-0000-4000-8000-000000000002'
const categoryId = '20000000-0000-4000-8000-000000000001'

function createCategoryClient({ role = 'user', calls = [] } = {}) {
  const rows = [
    {
      id: categoryId,
      name: 'Electronics',
      slug: 'electronics',
      is_active: true,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      name: 'Old category',
      slug: 'old-category',
      is_active: false,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    },
  ]

  return {
    from(table) {
      const filters = []
      const builder = {
        select() {
          return this
        },
        eq(column, value) {
          filters.push([column, value])
          return this
        },
        order() {
          return this
        },
        maybeSingle() {
          const idFilter = filters.find(([column]) => column === 'id')
          return Promise.resolve({
            data: idFilter ? { role } : null,
            error: null,
          })
        },
        then(resolve, reject) {
          const sourceRows = table === 'categories' ? rows : []
          const data = sourceRows.filter((row) =>
            filters.every(([column, value]) => row[column] === value),
          )
          return Promise.resolve({ data, error: null }).then(resolve, reject)
        },
      }
      return builder
    },
    async rpc(name, parameters) {
      calls.push({ name, parameters })
      return {
        data: {
          id: categoryId,
          name: parameters.p_name,
          slug: 'technology',
          is_active: parameters.p_is_active ?? true,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
        },
        error: null,
      }
    },
  }
}

function createTestServer() {
  const calls = []
  const app = express()
  app.use(express.json())
  app.use(
    '/api/v1',
    createCategoriesRoutes({
      publicSupabaseClient: createCategoryClient(),
      authenticate(req, res, next) {
        const token = req.get('authorization')
        if (!token) {
          return res.status(401).json({ success: false })
        }
        const admin = token === 'Bearer admin-token'
        req.user = { id: admin ? adminId : userId }
        req.supabase = createCategoryClient({
          role: admin ? 'admin' : 'user',
          calls,
        })
        return next()
      },
    }),
  )
  const server = app.listen(0, '127.0.0.1')
  return {
    calls,
    async withServer(run) {
      await once(server, 'listening')
      const address = server.address()
      try {
        await run(`http://127.0.0.1:${address.port}/api/v1`)
      } finally {
        server.close()
        await once(server, 'close')
      }
    },
  }
}

async function readJson(response) {
  return { status: response.status, body: await response.json() }
}

test('public category list exposes only active category options', async () => {
  const harness = createTestServer()
  await harness.withServer(async (baseUrl) => {
    const response = await readJson(await fetch(`${baseUrl}/categories`))
    assert.equal(response.status, 200)
    assert.deepEqual(response.body.data.categories, [
      { id: categoryId, name: 'Electronics', slug: 'electronics' },
    ])
  })
})

test('category write authorization comes from the database-backed role', async () => {
  const harness = createTestServer()
  await harness.withServer(async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/admin/categories`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ name: 'Technology', role: 'admin' }),
      }),
    )
    assert.equal(response.status, 403)
    assert.deepEqual(harness.calls, [])
  })
})

test('administrator writes use narrow RPC inputs and reject client-supplied role fields', async () => {
  const harness = createTestServer()
  await harness.withServer(async (baseUrl) => {
    const listing = await readJson(
      await fetch(`${baseUrl}/admin/categories`, {
        headers: { authorization: 'Bearer admin-token' },
      }),
    )
    assert.equal(listing.status, 200)
    assert.equal(listing.body.data.categories.length, 2)

    const rejected = await readJson(
      await fetch(`${baseUrl}/admin/categories`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer admin-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ name: 'Technology', role: 'user' }),
      }),
    )
    assert.equal(rejected.status, 400)
    assert.deepEqual(harness.calls, [])

    const created = await readJson(
      await fetch(`${baseUrl}/admin/categories`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer admin-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ name: 'Technology' }),
      }),
    )
    assert.equal(created.status, 201)
    assert.equal(created.body.data.category.name, 'Technology')
    assert.deepEqual(harness.calls, [
      {
        name: 'create_admin_category',
        parameters: { p_name: 'Technology' },
      },
    ])

    const updated = await readJson(
      await fetch(`${baseUrl}/admin/categories/${categoryId}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer admin-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ name: 'Technology', isActive: false }),
      }),
    )
    assert.equal(updated.status, 200)
    assert.equal(updated.body.data.category.isActive, false)
    assert.deepEqual(harness.calls[1], {
      name: 'update_admin_category',
      parameters: {
        p_category_id: categoryId,
        p_name: 'Technology',
        p_is_active: false,
      },
    })
  })
})
