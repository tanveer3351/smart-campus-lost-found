import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

process.env.PORT = '3000'
process.env.CLIENT_ORIGIN = 'http://localhost:5173'
process.env.NODE_ENV = 'test'
process.env.SUPABASE_URL = 'https://unit-test.supabase.co'
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_unit_test_key'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service_role_unit_test_key'
delete process.env.SUPABASE_ANON_KEY

const { createApp } = await import('../src/app.js')

const userId = '10000000-0000-4000-8000-000000000001'
const adminId = '10000000-0000-4000-8000-000000000002'
const otherUserId = '10000000-0000-4000-8000-000000000003'
const categoryId = '20000000-0000-4000-8000-000000000001'
const itemIds = {
  lostOlder: '30000000-0000-4000-8000-000000000001',
  lostNewer: '30000000-0000-4000-8000-000000000002',
  found: '30000000-0000-4000-8000-000000000003',
}

const categories = [
  { id: categoryId, name: 'Electronics', slug: 'electronics', is_active: true },
]

function createItem(overrides = {}) {
  return {
    id: itemIds.lostOlder,
    report_type: 'lost',
    category_id: categoryId,
    title: 'Blue charger',
    description: 'A power adapter with a blue mark.',
    keywords: ['charger', 'blue'],
    location: 'Science Lab',
    occurrence_date: '2026-12-01',
    time_range: '13:00',
    color: 'Blue',
    brand: 'Campus',
    item_condition: null,
    status: 'pending',
    moderation_status: 'approved',
    created_at: '2026-12-01T10:00:00.000Z',
    category_name: 'Electronics',
    category_slug: 'electronics',
    ...overrides,
  }
}

function createDataClient({
  scope,
  categories: categoryRows,
  items,
  insertedItems,
  privateDetails,
  calls,
  errors,
  rpcErrors = {},
  photoErrors,
  photoObjects,
  owner,
}) {
  const allItems = () => [...items, ...insertedItems]
  const storage = {
    from(bucket) {
      return {
        async upload(path, buffer, options) {
          calls.push({ scope, operation: 'photo-upload', bucket, path, options })
          if (photoErrors?.upload) {
            return { data: null, error: photoErrors.upload }
          }
          const itemId = path.split('/')[1]
          const item = allItems().find((candidate) => candidate.id === itemId)
          if (
            bucket !== 'item-photos' ||
            scope !== 'user' ||
            !item ||
            item.owner_id !== owner ||
            item.moderation_status !== 'pending'
          ) {
            return { data: null, error: { code: '42501' } }
          }
          photoObjects.set(path, { buffer, options })
          return { data: { path }, error: null }
        },
        async list(prefix) {
          calls.push({ scope, operation: 'photo-list', bucket, prefix })
          if (photoErrors?.list) {
            return { data: null, error: photoErrors.list }
          }
          const itemId = prefix.split('/')[1]
          const item = allItems().find((candidate) => candidate.id === itemId)
          if (
            !item ||
            (scope === 'public' && item.moderation_status !== 'approved') ||
            (scope === 'user' &&
              item.moderation_status !== 'approved' &&
              item.owner_id !== owner)
          ) {
            return { data: [], error: null }
          }
          return {
            data: [...photoObjects.keys()]
              .filter((path) => path.startsWith(`${prefix}/`))
              .map((path) => ({
                name: path.slice(prefix.length + 1),
                created_at: '2026-12-05T00:00:00.000Z',
              })),
            error: null,
          }
        },
        async createSignedUrl(path, expiresIn) {
          calls.push({ scope, operation: 'photo-sign', bucket, path, expiresIn })
          if (photoErrors?.sign) {
            return { data: null, error: photoErrors.sign }
          }
          const itemId = path.split('/')[1]
          const item = allItems().find((candidate) => candidate.id === itemId)
          if (
            !photoObjects.has(path) ||
            !item ||
            (scope === 'public' && item.moderation_status !== 'approved') ||
            (scope === 'user' &&
              item.moderation_status !== 'approved' &&
              item.owner_id !== owner)
          ) {
            return { data: null, error: { code: '42501' } }
          }
          return {
            data: {
              signedUrl: `https://unit-test.supabase.co/storage/v1/object/sign/${bucket}/${path}?token=signed`,
            },
            error: null,
          }
        },
        async remove(paths) {
          calls.push({ scope, operation: 'photo-remove', bucket, paths })
          if (photoErrors?.remove) {
            return { data: null, error: photoErrors.remove }
          }
          if (scope !== 'user') {
            return { data: null, error: { code: '42501' } }
          }
          for (const path of paths) {
            const segments = path.split('/')
            const itemId =
              segments[0] === 'reports' ? segments[1] : segments[2]
            const item = allItems().find((candidate) => candidate.id === itemId)
            if (
              !item ||
              item.owner_id !== owner ||
              item.moderation_status !== 'pending'
            ) {
              return { data: null, error: { code: '42501' } }
            }
            photoObjects.delete(path)
          }
          return { data: [], error: null }
        },
      }
    },
  }

  return {
    storage,
    async rpc(functionName, parameters) {
      calls.push({
        scope,
        functionName,
        parameters,
        operation: 'rpc',
      })
      const configuredError =
        rpcErrors[functionName] ?? photoErrors?.rpc?.[functionName]
      if (configuredError) {
        return { data: null, error: configuredError }
      }
      if (functionName === 'approve_own_admin_item_report') {
        const item = allItems().find(
          (candidate) => candidate.id === parameters.p_item_id,
        )
        if (
          scope !== 'admin' ||
          !item ||
          item.owner_id !== owner
        ) {
          return { data: null, error: { code: '42501' } }
        }
        if (item.moderation_status !== 'pending') {
          return { data: null, error: { code: '40001' } }
        }
        item.moderation_status = 'approved'
        return {
          data: {
            itemId: item.id,
            moderationStatus: 'approved',
            moderatedAt: '2026-12-07T10:00:00.000Z',
          },
          error: null,
        }
      }
      if (functionName === 'record_item_view') {
        const item = allItems().find(
          (candidate) => candidate.id === parameters.p_item_id,
        )
        if (
          !item ||
          (item.moderation_status !== 'approved' &&
            scope !== 'admin' &&
            !(scope === 'user' && item.owner_id === owner))
        ) {
          return { data: null, error: null }
        }
        item.view_count = Number(item.view_count ?? 0) + 1
        return { data: item.view_count, error: null }
      }
      if (functionName !== 'set_item_photo_path' || scope !== 'user') {
        return { data: null, error: { code: '42501' } }
      }
      const item = allItems().find(
        (candidate) => candidate.id === parameters.p_item_id,
      )
      if (
        !item ||
        item.owner_id !== owner ||
        item.moderation_status !== 'pending'
      ) {
        return { data: null, error: { code: '42501' } }
      }
      if ((item.image_path ?? null) !== parameters.p_expected_image_path) {
        return { data: null, error: { code: '40001' } }
      }
      if (
        (parameters.p_image_path &&
          !photoObjects.has(parameters.p_image_path))
      ) {
        return { data: null, error: { code: '42501' } }
      }
      item.image_path = parameters.p_image_path
      return { data: null, error: null }
    },
    from(table) {
      const state = {
        table,
        operation: 'select',
        filters: [],
        orders: [],
        selection: null,
        range: null,
        insertValue: null,
      }

      const execute = () => {
        calls.push({
          scope,
          table: state.table,
          operation: state.operation,
          selection: state.selection,
          filters: [...state.filters],
          orders: [...state.orders],
          range: state.range,
          insertValue: state.insertValue,
          updateValue: state.updateValue,
        })

        const configuredError = errors?.[table]?.[state.operation]
        if (configuredError) {
          return {
            data: null,
            error: configuredError,
            count: null,
          }
        }

        if (state.operation === 'insert' && table === 'items') {
          const item = {
            id: '30000000-0000-4000-8000-000000000099',
            ...state.insertValue,
            owner_id: owner,
            status:
              state.insertValue.report_type === 'found'
                ? 'unclaimed'
                : 'pending',
            moderation_status: 'pending',
            created_at: '2026-12-05T00:00:00.000Z',
          }
          insertedItems.push(item)
          return { data: item, error: null, count: null }
        }

        if (state.operation === 'select' && table === 'profiles') {
          const idFilter = state.filters.find(
            ([kind, column]) => kind === 'eq' && column === 'id',
          )
          return {
            data:
              idFilter?.[2] === owner
                ? [{ role: scope === 'admin' ? 'admin' : 'user' }]
                : [],
            error: null,
            count: null,
          }
        }

        if (state.operation === 'insert' && table === 'item_private_details') {
          privateDetails.push(state.insertValue)
          return { data: null, error: null, count: null }
        }

        if (state.operation === 'delete' && table === 'items') {
          const idFilter = state.filters.find(
            ([kind, column]) => kind === 'eq' && column === 'id',
          )
          const index = insertedItems.findIndex(
            (item) => item.id === idFilter?.[2],
          )
          const deleted = index >= 0 ? insertedItems.splice(index, 1)[0] : null
          return { data: deleted ? { id: deleted.id } : null, error: null, count: null }
        }

        if (state.operation === 'update' && table === 'items') {
          const idFilter = state.filters.find(
            ([kind, column]) => kind === 'eq' && column === 'id',
          )
          const moderationFilter = state.filters.find(
            ([kind, column]) =>
              kind === 'eq' && column === 'moderation_status',
          )
          const item = allItems().find(
            (candidate) =>
              candidate.id === idFilter?.[2] &&
              (scope === 'admin' || candidate.owner_id === owner) &&
              (!moderationFilter ||
                candidate.moderation_status === moderationFilter[2]),
          )
          if (item) {
            Object.assign(item, state.updateValue, {
              updated_at: '2026-12-07T10:00:00.000Z',
            })
          }
          return {
            data: item ? [{ id: item.id }] : [],
            error: null,
            count: item ? 1 : 0,
          }
        }

        const sourceRows =
          table === 'categories'
            ? categoryRows
            : table === 'items' ||
                table === 'public_item_reports' ||
                table === 'owned_item_reports'
              ? [...items, ...insertedItems]
              : []
        const viewRows =
          table === 'public_item_reports'
            ? sourceRows.filter(
                (row) =>
                  row.moderation_status === 'approved' ||
                  ((scope === 'user' || scope === 'admin') &&
                    (row.owner_id === owner || scope === 'admin')),
              )
            : table === 'owned_item_reports'
              ? sourceRows.filter(
                  (row) => row.owner_id === owner || scope === 'admin',
                )
            : sourceRows
        let rows = viewRows.filter((row) =>
          state.filters.every(([kind, column, value]) => {
            if (kind === 'eq') {
              return row[column] === value
            }
            if (kind === 'ilike') {
              const normalizedPattern = value.toLowerCase()
              const actual = String(row[column] ?? '').toLowerCase()
              return normalizedPattern.includes('%')
                ? actual.includes(normalizedPattern.replace(/%/g, ''))
                : actual === normalizedPattern
            }
            return true
          }),
        )

        if (state.orExpression) {
          const alternatives = state.orExpression.split(',')
          rows = rows.filter((row) =>
            alternatives.some((alternative) => {
              const match = /^([a-z_]+)\.ilike\.%(.*)%$/i.exec(alternative)
              return Boolean(
                match &&
                  String(row[match[1]] ?? '')
                    .toLowerCase()
                    .includes(match[2].toLowerCase()),
              )
            }),
          )
        }

        for (const [column, options] of [...state.orders].reverse()) {
          rows.sort((left, right) => {
            const comparison = String(left[column] ?? '').localeCompare(
              String(right[column] ?? ''),
            )
            return options.ascending ? comparison : -comparison
          })
        }

        const count = rows.length
        if (state.range) {
          rows = rows.slice(state.range[0], state.range[1] + 1)
        }
        return { data: rows, error: null, count }
      }

      const builder = {
        select(selection) {
          state.selection = selection
          return builder
        },
        eq(column, value) {
          state.filters.push(['eq', column, value])
          return builder
        },
        ilike(column, value) {
          state.filters.push(['ilike', column, value])
          return builder
        },
        or(expression) {
          state.orExpression = expression
          return builder
        },
        order(column, options) {
          state.orders.push([column, options])
          return builder
        },
        range(start, end) {
          state.range = [start, end]
          return builder
        },
        insert(value) {
          state.operation = 'insert'
          state.insertValue = value
          return builder
        },
        update(value) {
          state.operation = 'update'
          state.updateValue = value
          return builder
        },
        delete() {
          state.operation = 'delete'
          return builder
        },
        async maybeSingle() {
          const result = execute()
          return {
            ...result,
            data: Array.isArray(result.data) ? result.data[0] ?? null : result.data,
          }
        },
        async single() {
          const result = execute()
          return {
            ...result,
            data: Array.isArray(result.data) ? result.data[0] ?? null : result.data,
          }
        },
        then(resolve, reject) {
          return Promise.resolve(execute()).then(resolve, reject)
        },
      }

      return builder
    },
  }
}

function createHarness({
  categoryRows = categories,
  publicItems = [],
  userItems = [],
  publicErrors = {},
  userErrors = {},
  authErrors = {},
  rollbackErrors = {},
  rpcErrors = {},
  photoErrors = {},
  photoObjects = new Map(),
} = {}) {
  const calls = []
  const insertedItems = []
  const privateDetails = []
  const userClientTokens = []
  const publicSupabaseClient = createDataClient({
    scope: 'public',
    categories: categoryRows,
    items: publicItems,
    insertedItems,
    privateDetails: [],
    calls,
    errors: publicErrors,
    rpcErrors,
    photoErrors,
    photoObjects,
    owner: null,
  })
  const serviceRoleSupabaseClient = createDataClient({
    scope: 'service_role',
    categories: categoryRows,
    items: publicItems,
    insertedItems: [],
    privateDetails: [],
    calls,
    errors: publicErrors,
    rpcErrors,
    photoErrors,
    photoObjects,
    owner: null,
  })
  const userSupabaseClient = (token) =>
    createDataClient({
      scope: token === 'admin-token' ? 'admin' : 'user',
        categories: categoryRows,
      items: userItems,
      insertedItems,
      privateDetails,
      calls,
      errors: {
        ...userErrors,
        ...(rollbackErrors.items
          ? {
              items: {
                ...userErrors.items,
                delete: rollbackErrors.items,
              },
            }
          : {}),
      },
      rpcErrors,
      photoErrors,
      photoObjects,
      owner:
        token === 'user-token'
          ? userId
          : token === 'admin-token'
            ? adminId
            : token === 'other-token'
              ? otherUserId
              : null,
    })
  const authClient = {
    auth: {
      async getUser(token) {
        if (authErrors[token]) {
          return { data: { user: null }, error: authErrors[token] }
        }
        return {
          data: {
            user:
              token === 'user-token'
                ? { id: userId, email: 'user@example.test' }
                : token === 'admin-token'
                  ? { id: adminId, email: 'admin@example.test' }
                  : token === 'other-token'
                    ? { id: otherUserId, email: 'other@example.test' }
                : null,
          },
          error: null,
        }
      },
    },
  }
  const app = createApp({
    authClient,
    userSupabaseClientFactory(token) {
      userClientTokens.push(token)
      return userSupabaseClient(token)
    },
    publicSupabaseClient,
    serviceRoleSupabaseClient,
  })

  return {
    app,
    calls,
    insertedItems,
    privateDetails,
    userClientTokens,
    photoObjects,
  }
}

async function withServer(app, callback) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()

  try {
    return await callback(`http://127.0.0.1:${address.port}`)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

async function readJson(response) {
  return { status: response.status, body: await response.json() }
}

function validReport(overrides = {}) {
  return {
    reportType: 'lost',
    title: 'Blue phone',
    category: 'Electronics',
    description: 'A blue phone with a distinctive case.',
    keywords: 'blue, phone',
    location: 'Science Lab',
    occurrenceDate: '2026-12-01',
    timeRange: '13:00',
    color: 'Blue',
    brand: 'Campus',
    uniqueIdentifier: 'serial clue',
    contactPreference: 'email',
    ...overrides,
  }
}

function reportFormData(report = validReport(), photo) {
  const formData = new FormData()
  for (const [field, value] of Object.entries(report)) {
    formData.append(field, String(value ?? ''))
  }
  if (photo) {
    formData.append(
      'photo',
      new Blob([photo.buffer], { type: photo.type }),
      photo.name,
    )
  }
  return formData
}

function validPngPhoto(name = 'item.png') {
  return {
    name,
    type: 'image/png',
    buffer: Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]),
  }
}

test('public listing returns approved reports with pagination and filters', async () => {
  const older = createItem({
    id: itemIds.lostOlder,
    title: 'Blue charger',
    occurrence_date: '2026-12-01',
    created_at: '2026-12-01T10:00:00.000Z',
  })
  const newer = createItem({
    id: itemIds.lostNewer,
    title: 'USB charger',
    occurrence_date: '2026-12-03',
    created_at: '2026-12-03T10:00:00.000Z',
  })
  const harness = createHarness({
    publicItems: [
      older,
      newer,
      createItem({
        id: itemIds.found,
        report_type: 'found',
        title: 'Lost charger',
      }),
      createItem({
        id: '30000000-0000-4000-8000-000000000004',
        moderation_status: 'pending',
      }),
    ],
  })

  await withServer(harness.app, async (baseUrl) => {
    const result = await readJson(
      await fetch(
        `${baseUrl}/api/v1/items?type=lost&keyword=charger&category=Electronics&location=Lab&page=2&limit=1`,
      ),
    )
    assert.equal(result.status, 200)
    assert.equal(result.body.success, true)
    assert.deepEqual(result.body.data.items.map((item) => item.id), [
      itemIds.lostOlder,
    ])
    assert.deepEqual(result.body.data.pagination, {
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
    })
  })

  const itemQuery = harness.calls.find(
    (call) =>
      call.scope === 'public' && call.table === 'public_item_reports',
  )
  assert.equal(itemQuery.table, 'public_item_reports')
  assert.ok(
    itemQuery.filters.some(
      ([kind, column, value]) =>
        kind === 'eq' && column === 'report_type' && value === 'lost',
    ),
  )
  assert.ok(
    itemQuery.filters.some(
      ([kind, column, value]) =>
        kind === 'eq' && column === 'category_id' && value === categoryId,
    ),
  )
  assert.ok(itemQuery.filters.some(([kind, column]) => kind === 'ilike' && column === 'location'))
  assert.deepEqual(itemQuery.range, [1, 1])
  assert.equal(itemQuery.selection.includes('owner_id'), false)
  assert.equal(itemQuery.selection.includes('image_path'), false)
  assert.equal(
    harness.calls.some((call) => call.functionName === 'record_item_view'),
    false,
  )
})

test('public item details only return approved public fields', async () => {
  const foundItem = createItem({
    id: itemIds.found,
    report_type: 'found',
    description: 'Secret identifying marks and contents.',
    keywords: ['secret clue'],
    time_range: 'A secret time window',
    color: 'Secret color',
    brand: 'Secret brand',
    owner_id: userId,
    image_path: `${userId}/reports/${itemIds.found}/photo.jpg`,
    view_count: 6,
    unique_identifier: 'private serial',
    reporter_email: 'reporter@example.test',
  })
  const harness = createHarness({ publicItems: [foundItem] })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${itemIds.found}`),
    )
    assert.equal(response.status, 200)
    assert.equal(response.body.data.item.description, null)
    assert.deepEqual(response.body.data.item.keywords, [])
    assert.equal(response.body.data.item.views, 6)
    const serialized = JSON.stringify(response.body)
    for (const privateValue of [
      'Secret identifying marks',
      'Secret color',
      'Secret brand',
      'A secret time window',
      'private serial',
      userId,
      'reporter@example.test',
      'image_path',
    ]) {
      assert.equal(serialized.includes(privateValue), false)
    }

    const missing = await readJson(
      await fetch(
        `${baseUrl}/api/v1/items/30000000-0000-4000-8000-000000000005`,
      ),
    )
    assert.equal(missing.status, 404)

    const invalid = await readJson(
      await fetch(`${baseUrl}/api/v1/items/not-a-uuid`),
    )
    assert.equal(invalid.status, 400)
  })
})

test('view tracking increments approved guest visits but not report listings or pending guest reports', async () => {
  const approved = createItem({
    id: itemIds.lostNewer,
    moderation_status: 'approved',
    view_count: 7,
  })
  const pending = createItem({
    id: itemIds.found,
    moderation_status: 'pending',
    owner_id: userId,
  })
  const rejected = createItem({
    id: '30000000-0000-4000-8000-000000000004',
    moderation_status: 'rejected',
    owner_id: userId,
  })
  const harness = createHarness({
    publicItems: [approved, pending, rejected],
    userItems: [approved, pending, rejected],
  })

  await withServer(harness.app, async (baseUrl) => {
    const listing = await readJson(await fetch(`${baseUrl}/api/v1/items`))
    assert.equal(listing.status, 200)
    assert.deepEqual(listing.body.data.items.map((item) => item.id), [
      approved.id,
    ])
    assert.equal(
      harness.calls.some((call) => call.functionName === 'record_item_view'),
      false,
    )

    const guestView = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${approved.id}/views`, {
        method: 'POST',
      }),
    )
    assert.equal(guestView.status, 200)
    assert.deepEqual(guestView.body.data.item, {
      id: approved.id,
      views: 8,
    })
    assert.equal(
      harness.calls.some(
        (call) =>
          call.scope === 'service_role' &&
          call.functionName === 'record_item_view',
      ),
      true,
    )
    assert.equal(
      harness.calls.some(
        (call) =>
          call.scope === 'public' &&
          call.functionName === 'record_item_view',
      ),
      false,
    )

    const pendingGuestView = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${pending.id}/views`, {
        method: 'POST',
      }),
    )
    assert.equal(pendingGuestView.status, 404)

    const rejectedGuestView = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${rejected.id}/views`, {
        method: 'POST',
      }),
    )
    assert.equal(rejectedGuestView.status, 404)
  })
})

test('view tracking permits an owner and admin for private reports but not another user', async () => {
  const pending = createItem({
    id: itemIds.found,
    moderation_status: 'pending',
    owner_id: userId,
  })
  const harness = createHarness({ userItems: [pending] })

  await withServer(harness.app, async (baseUrl) => {
    const ownerView = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${pending.id}/views`, {
        method: 'POST',
        headers: { authorization: 'Bearer user-token' },
      }),
    )
    assert.equal(ownerView.status, 200)
    assert.equal(ownerView.body.data.item.views, 1)
    assert.equal(
      harness.calls.some(
        (call) =>
          call.scope === 'user' &&
          call.functionName === 'record_item_view' &&
          call.parameters.p_item_id === pending.id,
      ),
      true,
    )

    const otherUserView = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${pending.id}/views`, {
        method: 'POST',
        headers: { authorization: 'Bearer other-token' },
      }),
    )
    assert.equal(otherUserView.status, 404)

    const adminView = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${pending.id}/views`, {
        method: 'POST',
        headers: { authorization: 'Bearer admin-token' },
      }),
    )
    assert.equal(adminView.status, 200)
    assert.equal(adminView.body.data.item.views, 2)
  })
})

test('invalid optional credentials cannot fall back to the guest service-role client', async () => {
  const approved = createItem({
    id: itemIds.lostNewer,
    moderation_status: 'approved',
  })
  const harness = createHarness({
    publicItems: [approved],
    authErrors: { 'expired-token': { status: 401 } },
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${approved.id}/views`, {
        method: 'POST',
        headers: { authorization: 'Bearer expired-token' },
      }),
    )

    assert.equal(response.status, 401)
    assert.equal(
      harness.calls.some((call) => call.functionName === 'record_item_view'),
      false,
    )
  })
})

test('view tracking database failures do not expose database details', async () => {
  const approved = createItem({
    id: itemIds.lostNewer,
    moderation_status: 'approved',
  })
  const harness = createHarness({
    publicItems: [approved],
    rpcErrors: {
      record_item_view: {
        code: 'XX000',
        message: 'SECRET database detail',
      },
    },
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${approved.id}/views`, {
        method: 'POST',
      }),
    )
    assert.equal(response.status, 503)
    assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
  })
})

test('report creation requires authentication', async () => {
  const harness = createHarness()

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(validReport()),
      }),
    )
    assert.equal(response.status, 401)
    assert.equal(response.body.success, false)
  })

  assert.deepEqual(harness.userClientTokens, [])
})

test('invalid pagination and search filters are rejected', async () => {
  const harness = createHarness()

  await withServer(harness.app, async (baseUrl) => {
    for (const search of [
      '?page=0',
      '?keyword=charger%2C%28title%29',
      '?unexpected=value',
    ]) {
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/items${search}`),
      )
      assert.equal(response.status, 400)
      assert.equal(response.body.success, false)
    }
  })

  assert.equal(
    harness.calls.some((call) => call.table === 'items'),
    false,
  )
})

test('my-report listing is authenticated, owner-scoped, filtered, and paginated', async () => {
  const first = createItem({
    id: '30000000-0000-4000-8000-000000000011',
    owner_id: userId,
    report_type: 'found',
    moderation_status: 'pending',
    title: 'Found blue phone',
    description: 'Distinctive case detail for its owner.',
    created_at: '2026-12-06T10:00:00.000Z',
  })
  const second = createItem({
    id: '30000000-0000-4000-8000-000000000012',
    owner_id: userId,
    report_type: 'found',
    moderation_status: 'pending',
    title: 'Found red phone',
    created_at: '2026-12-07T10:00:00.000Z',
  })
  const otherOwner = createItem({
    id: '30000000-0000-4000-8000-000000000013',
    owner_id: otherUserId,
    report_type: 'found',
    moderation_status: 'pending',
    title: 'Found private phone',
  })
  const harness = createHarness({ userItems: [first, second, otherOwner] })

  await withServer(harness.app, async (baseUrl) => {
    const unauthenticated = await readJson(
      await fetch(`${baseUrl}/api/v1/items/mine`),
    )
    assert.equal(unauthenticated.status, 401)

    const response = await readJson(
      await fetch(
        `${baseUrl}/api/v1/items/mine?type=found&keyword=phone&page=2&limit=1`,
        { headers: { authorization: 'Bearer user-token' } },
      ),
    )
    assert.equal(response.status, 200)
    assert.equal(response.body.data.items.length, 1)
    assert.equal(response.body.data.items[0].id, first.id)
    assert.equal(response.body.data.items[0].description, first.description)
    assert.equal(response.body.data.items[0].moderationStatus, 'pending')
    assert.deepEqual(response.body.data.pagination, {
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
    })
    const serialized = JSON.stringify(response.body)
    assert.equal(serialized.includes(userId), false)
    assert.equal(serialized.includes(otherUserId), false)
    assert.equal(serialized.includes('image_path'), false)

    const query = harness.calls.find(
      (call) =>
        call.table === 'owned_item_reports' &&
        call.scope === 'user' &&
        call.operation === 'select',
    )
    assert.ok(
      query.filters.some(
        ([kind, column, value]) =>
          kind === 'eq' && column === 'owner_id' && value === userId,
      ),
    )
    assert.deepEqual(query.range, [1, 1])
  })
})

test('owner report details reject invalid IDs and reports belonging to another user', async () => {
  const owned = createItem({
    id: '30000000-0000-4000-8000-000000000021',
    owner_id: userId,
    moderation_status: 'pending',
    view_count: 5,
  })
  const notOwned = createItem({
    id: '30000000-0000-4000-8000-000000000022',
    owner_id: otherUserId,
    moderation_status: 'pending',
  })
  const harness = createHarness({ userItems: [owned, notOwned] })

  await withServer(harness.app, async (baseUrl) => {
    const invalid = await readJson(
      await fetch(`${baseUrl}/api/v1/items/mine/not-a-uuid`, {
        headers: { authorization: 'Bearer user-token' },
      }),
    )
    assert.equal(invalid.status, 400)

    const ownResponse = await readJson(
      await fetch(`${baseUrl}/api/v1/items/mine/${owned.id}`, {
        headers: { authorization: 'Bearer user-token' },
      }),
    )
    assert.equal(ownResponse.status, 200)
    assert.equal(ownResponse.body.data.item.id, owned.id)
    assert.equal(ownResponse.body.data.item.description, owned.description)
    assert.equal(ownResponse.body.data.item.views, 5)

    const otherResponse = await readJson(
      await fetch(`${baseUrl}/api/v1/items/mine/${notOwned.id}`, {
        headers: { authorization: 'Bearer user-token' },
      }),
    )
    assert.equal(otherResponse.status, 404)

    const unavailable = createHarness({
      userItems: [owned],
      userErrors: {
        owned_item_reports: {
          select: { code: 'XX000', message: 'SECRET database error' },
        },
      },
    })
    const databaseError = await withServer(unavailable.app, async (url) =>
      readJson(
        await fetch(`${url}/api/v1/items/mine`, {
          headers: { authorization: 'Bearer user-token' },
        }),
      ),
    )
    assert.equal(databaseError.status, 503)
    assert.equal(JSON.stringify(databaseError.body).includes('SECRET'), false)
  })
})

test('owned-report view permission failures return a service error, not an empty list or user denial', async () => {
  const owned = createItem({
    id: '30000000-0000-4000-8000-000000000023',
    owner_id: userId,
    moderation_status: 'pending',
  })
  const harness = createHarness({
    userItems: [owned],
    userErrors: {
      owned_item_reports: {
        select: { code: '42501', message: 'permission denied for view' },
      },
    },
  })

  await withServer(harness.app, async (baseUrl) => {
    const listing = await readJson(
      await fetch(`${baseUrl}/api/v1/items/mine`, {
        headers: { authorization: 'Bearer user-token' },
      }),
    )
    assert.equal(listing.status, 503)
    assert.equal(listing.body.success, false)
    assert.equal(Object.hasOwn(listing.body, 'data'), false)
    assert.equal(JSON.stringify(listing.body).includes('permission denied'), false)

    const details = await readJson(
      await fetch(`${baseUrl}/api/v1/items/mine/${owned.id}`, {
        headers: { authorization: 'Bearer user-token' },
      }),
    )
    assert.equal(details.status, 503)
    assert.equal(details.body.success, false)
    assert.equal(Object.hasOwn(details.body, 'data'), false)
  })
})

test('report-view read errors are logged with safe diagnostics but not exposed in responses', async () => {
  const owned = createItem({
    id: '30000000-0000-4000-8000-000000000024',
    owner_id: userId,
    moderation_status: 'pending',
  })
  const databaseError = {
    code: '42501',
    message: 'permission denied for view',
    details: 'diagnostic details',
    hint: 'diagnostic hint',
    authorization: 'DO_NOT_LOG',
  }
  const harness = createHarness({
    userItems: [owned],
    userErrors: {
      owned_item_reports: {
        select: databaseError,
      },
    },
  })
  const loggedErrors = []
  const originalConsoleError = console.error
  let response

  console.error = (...args) => loggedErrors.push(args)
  try {
    response = await withServer(harness.app, async (baseUrl) =>
      readJson(
        await fetch(`${baseUrl}/api/v1/items/mine`, {
          headers: { authorization: 'Bearer user-token' },
        }),
      ),
    )
  } finally {
    console.error = originalConsoleError
  }

  assert.equal(response.status, 503)
  assert.equal(
    JSON.stringify(response.body).includes('permission denied for view'),
    false,
  )
  assert.equal(JSON.stringify(response.body).includes('diagnostic details'), false)
  assert.equal(JSON.stringify(response.body).includes('diagnostic hint'), false)
  assert.deepEqual(loggedErrors, [
    [
      'Report view read failed',
      {
        code: '42501',
        message: 'permission denied for view',
        details: 'diagnostic details',
        hint: 'diagnostic hint',
      },
    ],
  ])
})

test('pending owners can edit permitted fields but not ownership or lifecycle fields', async () => {
  const owned = createItem({
    id: '30000000-0000-4000-8000-000000000031',
    owner_id: userId,
    moderation_status: 'pending',
    title: 'Old title',
  })
  const harness = createHarness({ userItems: [owned] })

  await withServer(harness.app, async (baseUrl) => {
    const unauthenticated = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'No token' }),
      }),
    )
    assert.equal(unauthenticated.status, 401)

    const invalidId = await readJson(
      await fetch(`${baseUrl}/api/v1/items/not-a-uuid`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ title: 'Invalid ID' }),
      }),
    )
    assert.equal(invalidId.status, 400)

    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Updated title',
          description: 'Updated description.',
          keywords: 'blue, phone',
        }),
      }),
    )
    assert.equal(response.status, 200)
    assert.equal(response.body.data.item.title, 'Updated title')
    assert.equal(response.body.data.item.description, 'Updated description.')
    assert.deepEqual(response.body.data.item.keywords, ['blue', 'phone'])
    assert.equal(response.body.data.item.moderationStatus, 'pending')
    assert.equal(JSON.stringify(response.body).includes('owner_id'), false)

    const updateCall = harness.calls.find(
      (call) => call.table === 'items' && call.operation === 'update',
    )
    assert.deepEqual(updateCall.updateValue, {
      title: 'Updated title',
      description: 'Updated description.',
      keywords: ['blue', 'phone'],
    })
    for (const protectedField of [
      { owner_id: otherUserId },
      { status: 'resolved' },
      { moderation_status: 'approved' },
      { id: '30000000-0000-4000-8000-000000000032' },
      { reportType: 'found' },
      { category_id: categoryId },
      { image_path: 'another-owner/photo.png' },
    ]) {
      const rejected = await readJson(
        await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
          method: 'PATCH',
          headers: {
            authorization: 'Bearer user-token',
            'content-type': 'application/json',
          },
          body: JSON.stringify(protectedField),
        }),
      )
      assert.equal(rejected.status, 400)
    }

    const invalidField = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ title: '' }),
      }),
    )
    assert.equal(invalidField.status, 400)

    const invalidDate = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ occurrenceDate: '2026-02-31' }),
      }),
    )
    assert.equal(invalidDate.status, 400)

    const inactiveCategory = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ category: 'Inactive' }),
      }),
    )
    assert.equal(inactiveCategory.status, 400)
  })
})

test('non-owners cannot edit reports and verified admins can edit pending reports', async () => {
  const owned = createItem({
    id: '30000000-0000-4000-8000-000000000041',
    owner_id: userId,
    moderation_status: 'pending',
  })
  const harness = createHarness({ userItems: [owned] })

  await withServer(harness.app, async (baseUrl) => {
    const unauthorized = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer other-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ title: 'Unauthorized edit' }),
      }),
    )
    assert.equal(unauthorized.status, 404)
    assert.equal(owned.title, 'Blue charger')

    const adminResponse = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer admin-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ title: 'Admin updated title' }),
      }),
    )
    assert.equal(adminResponse.status, 200)
    assert.equal(adminResponse.body.data.item.title, 'Admin updated title')
  })
})

test('pending owners can edit other fields while keeping a now-inactive category', async () => {
  const owned = createItem({
    id: '30000000-0000-4000-8000-000000000033',
    owner_id: userId,
    moderation_status: 'pending',
    title: 'Old title',
  })
  const harness = createHarness({
    categoryRows: [
      { ...categories[0], is_active: false },
    ],
    userItems: [owned],
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${owned.id}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Updated title',
          category: 'Electronics',
        }),
      }),
    )
    assert.equal(response.status, 200)
    assert.equal(response.body.data.item.title, 'Updated title')
    assert.equal(response.body.data.item.category.name, 'Electronics')

    const updateCall = harness.calls.find(
      (call) => call.table === 'items' && call.operation === 'update',
    )
    assert.deepEqual(updateCall.updateValue, { title: 'Updated title' })
    assert.equal(
      harness.calls.some((call) => call.table === 'categories'),
      false,
    )
  })
})

test('reports outside pending review cannot be edited', async () => {
  const approved = createItem({
    id: '30000000-0000-4000-8000-000000000051',
    owner_id: userId,
    moderation_status: 'approved',
  })
  const harness = createHarness({ userItems: [approved] })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${approved.id}`, {
        method: 'PATCH',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ title: 'Changed after approval' }),
      }),
    )
    assert.equal(response.status, 409)
    assert.equal(approved.title, 'Blue charger')
  })
})

test('authenticated report creation uses schema fields and keeps private data private', async () => {
  const harness = createHarness()

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(validReport()),
      }),
    )
    assert.equal(response.status, 201)
    assert.equal(response.body.success, true)
    assert.equal(response.body.data.item.reportType, 'lost')
    assert.equal(response.body.data.item.status, 'pending')
    assert.equal(response.body.data.item.moderationStatus, 'pending')
    assert.equal(response.body.data.item.category.name, 'Electronics')
    assert.equal(harness.userClientTokens[0], 'user-token')

    const itemCall = harness.calls.find(
      (call) =>
        call.scope === 'user' &&
        call.table === 'items' &&
        call.operation === 'insert',
    )
    assert.deepEqual(itemCall.insertValue, {
      report_type: 'lost',
      category_id: categoryId,
      title: 'Blue phone',
      description: 'A blue phone with a distinctive case.',
      keywords: ['blue', 'phone'],
      location: 'Science Lab',
      occurrence_date: '2026-12-01',
      time_range: '13:00',
      color: 'Blue',
      brand: 'Campus',
      item_condition: null,
    })
    assert.equal(Object.hasOwn(itemCall.insertValue, 'owner_id'), false)
    assert.equal(Object.hasOwn(itemCall.insertValue, 'status'), false)
    assert.equal(Object.hasOwn(itemCall.insertValue, 'moderation_status'), false)
    assert.equal(
      harness.calls.some(
        (call) =>
          call.functionName === 'approve_own_admin_item_report',
      ),
      false,
    )
    const publicListing = await readJson(
      await fetch(`${baseUrl}/api/v1/items?type=lost`),
    )
    assert.equal(
      publicListing.body.data.items.some(
        (listedItem) => listedItem.id === response.body.data.item.id,
      ),
      false,
    )
    assert.deepEqual(harness.privateDetails[0], {
      item_id: '30000000-0000-4000-8000-000000000099',
      unique_identifier: 'serial clue',
      contact_preference: 'email',
    })
    const serialized = JSON.stringify(response.body)
    assert.equal(serialized.includes('serial clue'), false)
    assert.equal(serialized.includes('contactPreference'), false)
    assert.equal(serialized.includes(userId), false)
  })
})

test('verified administrator reports are auto-approved after private details are saved', async () => {
  const harness = createHarness()

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer admin-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(validReport()),
      }),
    )

    assert.equal(response.status, 201)
    assert.equal(response.body.data.item.moderationStatus, 'approved')
    assert.match(response.body.message, /approved/i)
    assert.equal(harness.insertedItems[0].moderation_status, 'approved')
    const publicListing = await readJson(
      await fetch(`${baseUrl}/api/v1/items?type=lost`),
    )
    assert.equal(
      publicListing.body.data.items.some(
        (listedItem) => listedItem.id === response.body.data.item.id,
      ),
      true,
    )
    assert.deepEqual(harness.privateDetails[0], {
      item_id: harness.insertedItems[0].id,
      unique_identifier: 'serial clue',
      contact_preference: 'email',
    })

    const roleLookupIndex = harness.calls.findIndex(
      (call) => call.table === 'profiles' && call.operation === 'select',
    )
    const privateDetailsIndex = harness.calls.findIndex(
      (call) =>
        call.table === 'item_private_details' &&
        call.operation === 'insert',
    )
    const approvalIndex = harness.calls.findIndex(
      (call) =>
        call.functionName === 'approve_own_admin_item_report' &&
        call.operation === 'rpc',
    )
    assert.ok(roleLookupIndex >= 0)
    assert.ok(privateDetailsIndex > roleLookupIndex)
    assert.ok(approvalIndex > privateDetailsIndex)
    assert.deepEqual(harness.calls[approvalIndex].parameters, {
      p_item_id: harness.insertedItems[0].id,
    })
  })
})

test('administrator approval failures are explicit and never report approval', async () => {
  const harness = createHarness({
    rpcErrors: {
      approve_own_admin_item_report: { code: 'XX000' },
    },
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer admin-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(validReport()),
      }),
    )

    assert.equal(response.status, 503)
    assert.match(response.body.message, /saved.*approval could not be confirmed/i)
    assert.equal(harness.insertedItems[0].moderation_status, 'pending')
  })
})

test('report creation fails closed when the database role lookup fails', async () => {
  const harness = createHarness({
    userErrors: {
      profiles: { select: { code: 'PROFILE_LOOKUP_FAILED' } },
    },
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer admin-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(validReport()),
      }),
    )
    assert.equal(response.status, 503)
    assert.equal(harness.insertedItems.length, 0)
    assert.equal(
      harness.calls.some(
        (call) => call.table === 'items' && call.operation === 'insert',
      ),
      false,
    )
  })
})

test('invalid request data and privileged fields are rejected', async () => {
  const harness = createHarness()

  await withServer(harness.app, async (baseUrl) => {
    const invalid = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(validReport({ occurrenceDate: '2026-02-30' })),
      }),
    )
    assert.equal(invalid.status, 400)

    const controlCharacter = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(validReport({ title: 'Blue\u0000phone' })),
      }),
    )
    assert.equal(controlCharacter.status, 400)

    const forged = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(
          validReport({
            owner_id: 'another-user',
            role: 'admin',
            moderation_status: 'approved',
            status: 'resolved',
          }),
        ),
      }),
    )
    assert.equal(forged.status, 400)

    const invalidEnum = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(
          validReport({
            reportType: 'found',
            condition: 'new',
            contactPreference: 'sms',
          }),
        ),
      }),
    )
    assert.equal(invalidEnum.status, 400)
  })

  assert.equal(
    harness.calls.some(
      (call) => call.scope === 'user' && call.table === 'items' && call.operation === 'insert',
    ),
    false,
  )
})

test('found reports normalize condition values and use the schema trigger status', async () => {
  const harness = createHarness()

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(
          validReport({
            reportType: 'found',
            condition: 'Excellent',
            uniqueIdentifier: '',
            contactPreference: 'platform',
          }),
        ),
      }),
    )
    assert.equal(response.status, 201)
    assert.equal(response.body.data.item.reportType, 'found')
    assert.equal(response.body.data.item.status, 'unclaimed')
  })

  const itemCall = harness.calls.find(
    (call) =>
      call.scope === 'user' &&
      call.table === 'items' &&
      call.operation === 'insert',
  )
  assert.equal(itemCall.insertValue.item_condition, 'excellent')
  assert.equal(itemCall.insertValue.report_type, 'found')
})

test('found reports can securely link to a publicly available lost report', async () => {
  const lostReport = createItem({
    id: itemIds.lostOlder,
    report_type: 'lost',
    moderation_status: 'approved',
  })
  const harness = createHarness({ publicItems: [lostReport] })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(
          validReport({
            reportType: 'found',
            relatedLostReportId: lostReport.id,
          }),
        ),
      }),
    )
    assert.equal(response.status, 201)
    assert.equal(
      harness.insertedItems[0].related_lost_report_id,
      lostReport.id,
    )
    assert.equal(
      Object.hasOwn(response.body.data.item, 'relatedLostReportId'),
      false,
    )
    assert.equal(JSON.stringify(response.body).includes(userId), false)
  })

  const linkValidation = harness.calls.find(
    (call) =>
      call.scope === 'public' &&
      call.table === 'public_item_reports' &&
      call.operation === 'select',
  )
  assert.equal(linkValidation.selection, 'id')
  assert.deepEqual(linkValidation.filters, [
    ['eq', 'id', lostReport.id],
    ['eq', 'report_type', 'lost'],
  ])
  const itemInsert = harness.calls.find(
    (call) =>
      call.scope === 'user' &&
      call.table === 'items' &&
      call.operation === 'insert',
  )
  assert.equal(itemInsert.insertValue.related_lost_report_id, lostReport.id)
})

test('found-report links reject unavailable or non-lost reports', async () => {
  const unavailableLostReport = createItem({
    id: itemIds.lostNewer,
    report_type: 'lost',
    moderation_status: 'pending',
  })
  const approvedFoundReport = createItem({
    id: itemIds.found,
    report_type: 'found',
    moderation_status: 'approved',
  })

  for (const sourceReport of [unavailableLostReport, approvedFoundReport]) {
    const harness = createHarness({ publicItems: [sourceReport] })
    await withServer(harness.app, async (baseUrl) => {
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/items`, {
          method: 'POST',
          headers: {
            authorization: 'Bearer user-token',
            'content-type': 'application/json',
          },
          body: JSON.stringify(
            validReport({
              reportType: 'found',
              relatedLostReportId: sourceReport.id,
            }),
          ),
        }),
      )
      assert.equal(response.status, 400)
      assert.equal(
        response.body.message,
        'The linked Lost Item report is not available.',
      )
    })
    assert.equal(harness.insertedItems.length, 0)
    assert.equal(
      harness.calls.some(
        (call) =>
          call.scope === 'user' &&
          call.table === 'items' &&
          call.operation === 'insert',
      ),
      false,
    )
  }
})

test('database and RLS failures return sanitized API errors', async () => {
  const listingHarness = createHarness({
    publicErrors: {
    public_item_reports: {
        select: { code: 'XX000', message: 'SECRET database failure' },
      },
    },
  })
  await withServer(listingHarness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`),
    )
    assert.equal(response.status, 503)
    assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
  })

  const authorizationHarness = createHarness({
    userErrors: {
      items: {
        insert: { code: '42501', message: 'SECRET RLS failure' },
      },
    },
  })
  await withServer(authorizationHarness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(validReport()),
      }),
    )
    assert.equal(response.status, 403)
    assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
  })
})

test('public report view permission failures return a retryable service error instead of empty results', async () => {
  const harness = createHarness({
    publicErrors: {
      public_item_reports: {
        select: { code: '42501', message: 'permission denied for view' },
      },
    },
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(await fetch(`${baseUrl}/api/v1/items`))
    assert.equal(response.status, 503)
    assert.equal(response.body.success, false)
    assert.equal(Object.hasOwn(response.body, 'data'), false)
    assert.equal(JSON.stringify(response.body).includes('permission denied'), false)
  })
})

test('failed private detail writes attempt to remove the pending report', async () => {
  const harness = createHarness({
    userErrors: {
      item_private_details: {
        insert: { code: 'XX000', message: 'SECRET private write failure' },
      },
    },
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer user-token',
          'content-type': 'application/json',
        },
        body: JSON.stringify(validReport()),
      }),
    )
    assert.equal(response.status, 503)
    assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
    assert.equal(harness.insertedItems.length, 0)
    assert.ok(
      harness.calls.some(
        (call) =>
          call.scope === 'user' &&
          call.table === 'items' &&
          call.operation === 'delete',
      ),
    )
  })
})

  test('public listings sign approved photos without exposing storage paths', async () => {
    const approvedPath =
      'reports/30000000-0000-4000-8000-000000000001/11111111-1111-4111-8111-111111111111.png'
    const pendingPath =
      'reports/30000000-0000-4000-8000-000000000004/22222222-2222-4222-8222-222222222222.png'
    const photoObjects = new Map([
      [approvedPath, { buffer: validPngPhoto().buffer }],
      [pendingPath, { buffer: validPngPhoto().buffer }],
    ])
    const harness = createHarness({
      publicItems: [
        createItem({ image_path: approvedPath }),
        createItem({
          id: '30000000-0000-4000-8000-000000000004',
          moderation_status: 'pending',
          image_path: pendingPath,
        }),
      ],
      photoObjects,
    })

    await withServer(harness.app, async (baseUrl) => {
      const listing = await readJson(await fetch(`${baseUrl}/api/v1/items`))
      assert.equal(listing.status, 200)
      assert.equal(listing.body.data.items.length, 1)
      assert.match(listing.body.data.items[0].photoUrl, /token=signed/)
      const serialized = JSON.stringify(listing.body)
      assert.equal(serialized.includes('image_path'), false)
      const signedPhotoUrl = new URL(listing.body.data.items[0].photoUrl)
      assert.equal(
        signedPhotoUrl.pathname,
        `/storage/v1/object/sign/item-photos/${approvedPath}`,
      )
      assert.equal(
        Object.hasOwn(listing.body.data.items[0], 'image_path'),
        false,
      )
      assert.equal(serialized.includes(userId), false)
      assert.equal(serialized.includes(pendingPath), false)

      const approvedDetail = await readJson(
        await fetch(`${baseUrl}/api/v1/items/${itemIds.lostOlder}`),
      )
      assert.equal(approvedDetail.status, 200)
      assert.match(approvedDetail.body.data.item.photoUrl, /token=signed/)

      const pending = await readJson(
        await fetch(
          `${baseUrl}/api/v1/items/30000000-0000-4000-8000-000000000004`,
        ),
      )
      assert.equal(pending.status, 404)
      assert.equal(
        harness.calls.some(
          (call) =>
            call.operation === 'photo-list' &&
            call.prefix === 'reports/30000000-0000-4000-8000-000000000004',
        ),
        false,
      )
    })
  })

  test('unauthenticated photo-bearing report creation is rejected before upload parsing', async () => {
    const harness = createHarness()
    await withServer(harness.app, async (baseUrl) => {
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/items`, {
          method: 'POST',
          body: reportFormData(validReport(), validPngPhoto()),
        }),
      )
      assert.equal(response.status, 401)
    })

    assert.deepEqual(harness.userClientTokens, [])
    assert.equal(
      harness.calls.some((call) => call.operation === 'photo-upload'),
      false,
    )
  })

  test('photo upload rejects invalid MIME, extension, signature, and oversized files', async () => {
    const invalidCases = [
      { ...validPngPhoto(), type: 'image/svg+xml', name: 'item.svg' },
      { ...validPngPhoto(), name: 'item.jpg' },
      {
        ...validPngPhoto(),
        buffer: Buffer.from('<svg></svg>'),
      },
    ]

    for (const photo of invalidCases) {
      const harness = createHarness()
      await withServer(harness.app, async (baseUrl) => {
        const response = await readJson(
          await fetch(`${baseUrl}/api/v1/items`, {
            method: 'POST',
            headers: { authorization: 'Bearer user-token' },
            body: reportFormData(validReport(), photo),
          }),
        )
        assert.equal(response.status, 400)
        assert.equal(response.body.message, 'Choose a valid JPG, PNG, or WebP image.')
      })
      assert.equal(harness.insertedItems.length, 0)
    }

    const harness = createHarness()
    const oversizedPhoto = {
      ...validPngPhoto(),
      buffer: Buffer.concat([
        validPngPhoto().buffer,
        Buffer.alloc(5 * 1024 * 1024),
      ]),
    }
    await withServer(harness.app, async (baseUrl) => {
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/items`, {
          method: 'POST',
          headers: { authorization: 'Bearer user-token' },
          body: reportFormData(validReport(), oversizedPhoto),
        }),
      )
      assert.equal(response.status, 413)
    })
    assert.equal(harness.insertedItems.length, 0)
  })

  test('photo upload failure cleans the object and rolls back the report', async () => {
    const harness = createHarness({
      photoErrors: { upload: { code: 'XX000', message: 'SECRET storage error' } },
    })

    await withServer(harness.app, async (baseUrl) => {
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/items`, {
          method: 'POST',
          headers: { authorization: 'Bearer user-token' },
          body: reportFormData(validReport(), validPngPhoto()),
        }),
      )
      assert.equal(response.status, 503)
      assert.equal(response.body.message, 'The item photo could not be uploaded. Please try again.')
      assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
    })

    assert.equal(harness.insertedItems.length, 0)
    assert.ok(
      harness.calls.some((call) => call.operation === 'photo-remove'),
    )
  })

  test('private-detail failure removes an uploaded photo before report rollback', async () => {
    const harness = createHarness({
      userErrors: {
        item_private_details: {
          insert: { code: 'XX000', message: 'SECRET private write failure' },
        },
      },
    })

    await withServer(harness.app, async (baseUrl) => {
      const response = await readJson(
        await fetch(`${baseUrl}/api/v1/items`, {
          method: 'POST',
          headers: { authorization: 'Bearer user-token' },
          body: reportFormData(validReport(), validPngPhoto()),
        }),
      )
      assert.equal(response.status, 503)
      assert.equal(harness.insertedItems.length, 0)
      assert.equal(harness.photoObjects.size, 0)
      assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
    })
  })

  test('authenticated owners can replace and remove photos from pending reports', async () => {
    const harness = createHarness()
    const originalPhoto = validPngPhoto('original.png')
    const replacementPhoto = validPngPhoto('replacement.png')

    await withServer(harness.app, async (baseUrl) => {
      const created = await readJson(
        await fetch(`${baseUrl}/api/v1/items`, {
          method: 'POST',
          headers: { authorization: 'Bearer user-token' },
          body: reportFormData(
            validReport({
              uniqueIdentifier: '',
              contactPreference: 'platform',
            }),
            originalPhoto,
          ),
        }),
      )
      assert.equal(created.status, 201)
      const itemId = created.body.data.item.id
      const originalPath = harness.insertedItems[0].image_path
      assert.match(originalPath, new RegExp(`^reports/${itemId}/`))
      assert.equal(JSON.stringify(created.body).includes(originalPath), false)

      const replacementForm = new FormData()
      replacementForm.append(
        'photo',
        new Blob([replacementPhoto.buffer], { type: replacementPhoto.type }),
        replacementPhoto.name,
      )
      const replaced = await readJson(
        await fetch(`${baseUrl}/api/v1/items/${itemId}/photo`, {
          method: 'PUT',
          headers: { authorization: 'Bearer user-token' },
          body: replacementForm,
        }),
      )
      assert.equal(replaced.status, 200)
      assert.equal(replaced.body.data.item.photoUpdated, true)
      assert.equal(harness.photoObjects.size, 1)
      assert.notEqual(harness.insertedItems[0].image_path, originalPath)

      const removed = await readJson(
        await fetch(`${baseUrl}/api/v1/items/${itemId}/photo`, {
          method: 'DELETE',
          headers: { authorization: 'Bearer user-token' },
        }),
      )
      assert.equal(removed.status, 200)
      assert.equal(removed.body.data.item.photoRemoved, true)
      assert.equal(harness.insertedItems[0].image_path, null)
      assert.equal(harness.photoObjects.size, 0)
    })
  })

  test('pending reports owned by another user cannot be replaced or removed', async () => {
    const otherOwnerId = '90000000-0000-4000-8000-000000000001'
    const otherItem = createItem({
      id: itemIds.found,
      moderation_status: 'pending',
      owner_id: otherOwnerId,
      image_path: `${otherOwnerId}/reports/${itemIds.found}/photo.png`,
    })
    const harness = createHarness({ userItems: [otherItem] })
    const replacementForm = new FormData()
    const photo = validPngPhoto()
    replacementForm.append(
      'photo',
      new Blob([photo.buffer], { type: photo.type }),
      photo.name,
    )

    await withServer(harness.app, async (baseUrl) => {
      const replaced = await readJson(
        await fetch(`${baseUrl}/api/v1/items/${itemIds.found}/photo`, {
          method: 'PUT',
          headers: { authorization: 'Bearer user-token' },
          body: replacementForm,
        }),
      )
      assert.equal(replaced.status, 404)

      const removed = await readJson(
        await fetch(`${baseUrl}/api/v1/items/${itemIds.found}/photo`, {
          method: 'DELETE',
          headers: { authorization: 'Bearer user-token' },
        }),
      )
      assert.equal(removed.status, 404)
    })

    assert.equal(
      harness.calls.some((call) => call.operation === 'photo-upload'),
      false,
    )
    assert.equal(
      harness.calls.some((call) => call.operation === 'photo-remove'),
      false,
    )
})

test('photo deletion failure preserves the report photo reference', async () => {
  const path =
    `reports/${itemIds.found}/33333333-3333-4333-8333-333333333333.png`
  const item = createItem({
    id: itemIds.found,
    moderation_status: 'pending',
    owner_id: userId,
    image_path: path,
  })
  const harness = createHarness({
    userItems: [item],
    photoObjects: new Map([[path, { buffer: validPngPhoto().buffer }]]),
    photoErrors: {
      remove: { code: 'XX000', message: 'SECRET storage removal error' },
    },
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/items/${itemIds.found}/photo`, {
        method: 'DELETE',
        headers: { authorization: 'Bearer user-token' },
      }),
    )
    assert.equal(response.status, 503)
    assert.equal(response.body.message, 'The item photo could not be removed. Please try again.')
    assert.equal(JSON.stringify(response.body).includes('SECRET'), false)
    assert.equal(item.image_path, path)
    assert.equal(harness.photoObjects.has(path), true)
  })
})
