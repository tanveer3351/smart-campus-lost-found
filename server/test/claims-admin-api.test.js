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

const userId = '51000000-0000-4000-8000-000000000001'
const adminId = '51000000-0000-4000-8000-000000000002'
const otherId = '51000000-0000-4000-8000-000000000003'
const itemId = '52000000-0000-4000-8000-000000000001'
const claimId = '53000000-0000-4000-8000-000000000001'

const item = {
  id: itemId,
  owner_id: otherId,
  report_type: 'found',
  category_id: '54000000-0000-4000-8000-000000000001',
  category_name: 'Electronics',
  category_slug: 'electronics',
  title: 'Found blue backpack',
  description: 'Private clue: an engraved serial suffix.',
  keywords: ['backpack'],
  location: 'Library',
  occurrence_date: '2026-12-01',
  time_range: null,
  color: 'Blue',
  brand: 'Campus',
  item_condition: 'good',
  image_path: `reports/${itemId}/${claimId}.jpg`,
  status: 'unclaimed',
  moderation_status: 'pending',
  view_count: 12,
  created_at: '2026-12-01T10:00:00.000Z',
  updated_at: '2026-12-01T10:00:00.000Z',
}
const publicItem = { ...item, moderation_status: 'approved' }

const claim = {
  id: claimId,
  item_id: itemId,
  claimant_id: userId,
  details: 'It has a yellow keychain attached.',
  status: 'pending',
  review_note: null,
  reviewed_by: null,
  reviewed_at: null,
  created_at: '2026-12-02T10:00:00.000Z',
  updated_at: '2026-12-02T10:00:00.000Z',
}

function createHarness({ rpcErrors = {}, queryErrors = {} } = {}) {
  const calls = []
  const tokenUsers = new Map([
    ['user-token', { id: userId, email: 'user@example.test' }],
    ['admin-token', { id: adminId, email: 'admin@example.test' }],
    ['other-token', { id: otherId, email: 'other@example.test' }],
  ])
  const profiles = [
    { id: userId, full_name: 'Claimant' },
    { id: adminId, full_name: 'Administrator' },
    { id: otherId, full_name: 'Report owner' },
  ]

  class QueryBuilder {
    constructor(table, actorId) {
      this.table = table
      this.actorId = actorId
      this.operation = 'select'
      this.filters = []
      this.rangeValue = null
      this.orderValue = null
      this.selection = ''
      this.countRequested = false
    }

    select(columns, options) {
      this.selection = columns
      this.countRequested = options?.count === 'exact'
      return this
    }

    delete() {
      this.operation = 'delete'
      return this
    }

    eq(column, value) {
      this.filters.push(['eq', column, value])
      return this
    }

    in(column, values) {
      this.filters.push(['in', column, values])
      return this
    }

    range(start, end) {
      this.rangeValue = [start, end]
      return this
    }

    order(column, options) {
      this.orderValue = [column, options]
      return this
    }

    or(expression) {
      this.filters.push(['or', expression])
      return this
    }

    async maybeSingle() {
      return this.execute(true)
    }

    then(resolve, reject) {
      return Promise.resolve(this.execute(false)).then(resolve, reject)
    }

    execute(single) {
      calls.push({
        table: this.table,
        actorId: this.actorId,
        operation: this.operation,
        filters: this.filters,
        range: this.rangeValue,
        order: this.orderValue,
        selection: this.selection,
      })
      if (queryErrors[this.table]) {
        return { data: null, error: queryErrors[this.table], count: null }
      }

      const filterValue = (column) =>
        this.filters.find(([kind, filterColumn]) => kind === 'eq' && filterColumn === column)?.[2]
      const inValue = (column) =>
        this.filters.find(([kind, filterColumn]) => kind === 'in' && filterColumn === column)?.[2]

      if (this.table === 'profiles') {
        const id = filterValue('id')
        if (id) {
          return {
            data: single
              ? { role: id === adminId ? 'admin' : 'user' }
              : profiles.filter((profile) => profile.id === id),
            error: null,
          }
        }
        const ids = inValue('id') || []
        return {
          data: profiles.filter((profile) => ids.includes(profile.id)),
          error: null,
        }
      }

      if (this.table === 'claims') {
        const claimIdFilter = filterValue('id')
        const claimantFilter = filterValue('claimant_id')
        const statusFilter = filterValue('status')
        const statusInFilter = inValue('status')
        if (this.operation === 'delete') {
          const canDelete =
            claimIdFilter === claim.id &&
            claimantFilter === this.actorId &&
            claimantFilter === claim.claimant_id &&
            ['pending', 'needs_information'].includes(claim.status)
          return {
            data: single && canDelete ? { id: claim.id } : null,
            error: null,
          }
        }
        let rows =
          this.actorId === adminId
            ? [claim]
            : claimantFilter === this.actorId
              ? [claim]
              : []
        if (claimIdFilter) {
          rows = rows.filter((row) => row.id === claimIdFilter)
        }
        if (claimantFilter) {
          rows = rows.filter((row) => row.claimant_id === claimantFilter)
        }
        if (statusFilter) {
          rows = rows.filter((row) => row.status === statusFilter)
        }
        if (statusInFilter) {
          rows = rows.filter((row) => statusInFilter.includes(row.status))
        }
        const total = rows.length
        if (this.rangeValue) {
          const [start, end] = this.rangeValue
          rows = rows.slice(start, end + 1)
        }
        return { data: single ? rows[0] || null : rows, error: null, count: total }
      }

      if (
        this.table === 'owned_item_reports' ||
        this.table === 'public_item_reports'
      ) {
        const idFilter = filterValue('id')
        const idsFilter = inValue('id')
        const report = this.table === 'public_item_reports' ? publicItem : item
        let rows =
          this.table === 'owned_item_reports' && this.actorId === adminId
            ? [report]
            : this.table === 'public_item_reports' &&
                report.moderation_status === 'approved'
              ? [report]
              : []
        if (idFilter) {
          rows = rows.filter((row) => row.id === idFilter)
        }
        if (idsFilter) {
          rows = rows.filter((row) => idsFilter.includes(row.id))
        }
        const moderationFilter = filterValue('moderation_status')
        const typeFilter = filterValue('report_type')
        if (moderationFilter) {
          rows = rows.filter((row) => row.moderation_status === moderationFilter)
        }
        if (typeFilter) {
          rows = rows.filter((row) => row.report_type === typeFilter)
        }
        const total = rows.length
        if (this.rangeValue) {
          const [start, end] = this.rangeValue
          rows = rows.slice(start, end + 1)
        }
        return {
          data: single ? rows[0] || null : rows,
          error: null,
          count: total,
        }
      }

      if (this.table === 'admin_activity_logs') {
        const actionFilter = filterValue('action')
        const isReportActivity = actionFilter === 'report_approved'
        const rows = actionFilter
          ? [{
              id: '55000000-0000-4000-8000-000000000001',
              actor_id: adminId,
              action: actionFilter,
              target_type: isReportActivity ? 'item' : 'claim',
              target_id: isReportActivity ? itemId : claimId,
              reason: null,
              details: isReportActivity
                ? {
                    decision: 'approve',
                    automatic: true,
                    from_moderation_status: 'pending',
                    to_moderation_status: 'approved',
                  }
                : { decision: 'approved' },
              created_at: '2026-12-04T10:00:00.000Z',
            }]
          : []
        return {
          data: rows,
          error: null,
          count: rows.length,
        }
      }

      return { data: single ? null : [], error: null, count: 0 }
    }
  }

  const storage = {
    from(bucket) {
      return {
        async list(prefix, options) {
          calls.push({ operation: 'list-photos', bucket, prefix, options })
          return {
            data:
              prefix === `reports/${itemId}`
                ? [{ name: `${claimId}.jpg` }]
                : [],
            error: null,
          }
        },
        async createSignedUrl(path, expiresIn) {
          calls.push({ operation: 'create-signed-url', bucket, path, expiresIn })
          return {
            data: {
              signedUrl: `https://unit-test.supabase.co/storage/v1/object/sign/${bucket}/${path}?token=signed`,
            },
            error: null,
          }
        },
      }
    },
  }

  const app = createApp({
    authClient: {
      auth: {
        async getUser(token) {
          const user = tokenUsers.get(token)
          return user
            ? { data: { user }, error: null }
            : { data: { user: null }, error: { status: 401 } }
        },
      },
    },
    userSupabaseClientFactory(token) {
      const actorId = tokenUsers.get(token)?.id
      return {
        storage,
        from(table) {
          return new QueryBuilder(table, actorId)
        },
        async rpc(functionName, parameters) {
          calls.push({ operation: 'rpc', actorId, functionName, parameters })
          if (rpcErrors[functionName]) {
            return { data: null, error: rpcErrors[functionName] }
          }
          if (functionName === 'submit_item_claim') {
            return {
              data: {
                claim: {
                  id: claimId,
                  itemId: parameters.p_item_id,
                  details: parameters.p_details,
                  status: 'pending',
                },
              },
              error: null,
            }
          }
          if (functionName === 'review_item_claim') {
            return { data: { claimId, status: parameters.p_decision }, error: null }
          }
          if (functionName === 'moderate_item_report') {
            return {
              data: { itemId, moderationStatus: parameters.p_decision === 'approve' ? 'approved' : 'hidden' },
              error: null,
            }
          }
          if (functionName === 'complete_item_recovery') {
            return { data: { claimId, itemStatus: 'resolved' }, error: null }
          }
          return { data: { claimId, status: 'pending' }, error: null }
        },
      }
    },
    publicSupabaseClient: { from: () => ({}) },
  })

  return { app, calls }
}

async function withServer(app, callback) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  try {
    return await callback(`http://127.0.0.1:${address.port}`)
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
}

async function readJson(response) {
  return {
    status: response.status,
    body: await response.json(),
  }
}

function authHeaders(token, json = false) {
  return {
    authorization: `Bearer ${token}`,
    ...(json ? { 'content-type': 'application/json' } : {}),
  }
}

test('claim submission requires authentication, validates input, and derives identity server-side', async () => {
  const harness = createHarness()
  await withServer(harness.app, async (baseUrl) => {
    const unauthenticated = await readJson(
      await fetch(`${baseUrl}/api/v1/claims`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ itemId, details: 'My property.' }),
      }),
    )
    assert.equal(unauthenticated.status, 401)

    const invalid = await readJson(
      await fetch(`${baseUrl}/api/v1/claims`, {
        method: 'POST',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({
          itemId,
          details: 'Claim this',
          claimantId: otherId,
          status: 'approved',
        }),
      }),
    )
    assert.equal(invalid.status, 400)
    assert.equal(harness.calls.some((call) => call.functionName === 'submit_item_claim'), false)

    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/claims`, {
        method: 'POST',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({ itemId, details: 'My keychain is yellow.' }),
      }),
    )
    assert.equal(response.status, 201)
    assert.equal(response.body.data.claim.status, 'pending')
    const rpc = harness.calls.find((call) => call.functionName === 'submit_item_claim')
    assert.equal(rpc.actorId, userId)
    assert.deepEqual(rpc.parameters, {
      p_item_id: itemId,
      p_details: 'My keychain is yellow.',
    })
  })
})

test('claim creation maps duplicates, unavailable reports, invalid IDs, and database failures safely', async () => {
  const duplicateHarness = createHarness({
    rpcErrors: { submit_item_claim: { code: '23505', message: 'secret database detail' } },
  })
  await withServer(duplicateHarness.app, async (baseUrl) => {
    const duplicate = await readJson(
      await fetch(`${baseUrl}/api/v1/claims`, {
        method: 'POST',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({ itemId, details: 'Proof.' }),
      }),
    )
    assert.equal(duplicate.status, 409)
    assert.match(duplicate.body.message, /active claim/)
    assert.equal(JSON.stringify(duplicate.body).includes('secret database detail'), false)

    const invalidId = await readJson(
      await fetch(`${baseUrl}/api/v1/claims`, {
        method: 'POST',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({ itemId: 'bad-id', details: 'Proof.' }),
      }),
    )
    assert.equal(invalidId.status, 400)
  })

  const deniedHarness = createHarness({
    rpcErrors: {
      submit_item_claim: {
        code: '42501',
        message: 'This found-item report is not available for claims.',
      },
    },
  })
  await withServer(deniedHarness.app, async (baseUrl) => {
    const denied = await readJson(
      await fetch(`${baseUrl}/api/v1/claims`, {
        method: 'POST',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({ itemId, details: 'Proof.' }),
      }),
    )
    assert.equal(denied.status, 409)
    assert.equal(JSON.stringify(denied.body).includes('42501'), false)
  })

  const permissionHarness = createHarness({
    rpcErrors: {
      submit_item_claim: {
        code: '42501',
        message: 'permission denied for function submit_item_claim',
      },
    },
  })
  await withServer(permissionHarness.app, async (baseUrl) => {
    const unavailable = await readJson(
      await fetch(`${baseUrl}/api/v1/claims`, {
        method: 'POST',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({ itemId, details: 'Proof.' }),
      }),
    )
    assert.equal(unavailable.status, 503)
    assert.equal(unavailable.body.message, 'The claims service is temporarily unavailable.')
  })

  const authHarness = createHarness({
    rpcErrors: {
      submit_item_claim: {
        code: '42501',
        message: 'Authentication is required.',
      },
    },
  })
  await withServer(authHarness.app, async (baseUrl) => {
    const unauthenticated = await readJson(
      await fetch(`${baseUrl}/api/v1/claims`, {
        method: 'POST',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({ itemId, details: 'Proof.' }),
      }),
    )
    assert.equal(unauthenticated.status, 401)
  })
})

test('claimant listing is owner-scoped and excludes private item clue fields', async () => {
  const harness = createHarness()
  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/claims/mine?page=1&limit=12`, {
        headers: authHeaders('user-token'),
      }),
    )
    assert.equal(response.status, 200)
    assert.equal(response.body.data.claims.length, 1)
    assert.equal(response.body.data.claims[0].item.title, item.title)
    assert.match(
      response.body.data.claims[0].item.photoUrl,
      /\/item-photos\/reports\/.+\?token=signed$/,
    )
    assert.equal(response.body.data.claims[0].details, claim.details)
    assert.equal(JSON.stringify(response.body).includes('Private clue'), false)
    assert.equal(JSON.stringify(response.body).includes('owner_id'), false)
    const claimQuery = harness.calls.find(
      (call) => call.table === 'claims' && call.operation === 'select',
    )
    assert.ok(
      claimQuery.filters.some(
        ([kind, column, value]) =>
          kind === 'eq' && column === 'claimant_id' && value === userId,
      ),
    )
  })
})

test('claim dashboard summary returns owner-scoped counts and recent claim status', async () => {
  const harness = createHarness()
  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/claims/mine/summary`, {
        headers: authHeaders('user-token'),
      }),
    )
    assert.equal(response.status, 200)
    assert.deepEqual(response.body.data, {
      activeClaims: 1,
      claimHistory: 1,
      recentActivity: [
        {
          claimId,
          status: 'pending',
          updatedAt: claim.updated_at,
          item: {
            id: item.id,
            title: item.title,
            reportType: item.report_type,
          },
        },
      ],
    })
    assert.equal(JSON.stringify(response.body).includes(claim.details), false)
    assert.equal(JSON.stringify(response.body).includes('Private clue'), false)

    const claimQueries = harness.calls.filter(
      (call) => call.table === 'claims' && call.operation === 'select',
    )
    assert.equal(claimQueries.length, 2)
    assert.ok(
      claimQueries.every((call) =>
        call.filters.some(
          ([kind, column, value]) =>
            kind === 'eq' && column === 'claimant_id' && value === userId,
        ),
      ),
    )
    assert.ok(
      claimQueries.some((call) =>
        call.filters.some(
          ([kind, column, values]) =>
            kind === 'in' &&
            column === 'status' &&
            values.join(',') === 'pending,under_review,needs_information',
        ),
      ),
    )
  })
})

test('claimant response and withdrawal validate IDs and use restricted operations', async () => {
  const harness = createHarness()
  await withServer(harness.app, async (baseUrl) => {
    const invalidId = await readJson(
      await fetch(`${baseUrl}/api/v1/claims/not-a-uuid/respond`, {
        method: 'PATCH',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({ details: 'New evidence.' }),
      }),
    )
    assert.equal(invalidId.status, 400)

    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/claims/${claimId}/respond`, {
        method: 'PATCH',
        headers: authHeaders('user-token', true),
        body: JSON.stringify({ details: 'Additional identifying information.' }),
      }),
    )
    assert.equal(response.status, 200)
    assert.equal(
      harness.calls.find((call) => call.functionName === 'respond_to_claim_request')
        .parameters.p_claim_id,
      claimId,
    )

    const withdrawn = await readJson(
      await fetch(`${baseUrl}/api/v1/claims/${claimId}`, {
        method: 'DELETE',
        headers: authHeaders('user-token'),
      }),
    )
    assert.equal(withdrawn.status, 200)
    const deletion = harness.calls.find(
      (call) => call.table === 'claims' && call.operation === 'delete',
    )
    assert.ok(deletion.filters.some(([, column, value]) => column === 'claimant_id' && value === userId))
    assert.ok(deletion.filters.some(([, column, value]) => column === 'status' && value.includes('pending')))

    const otherUserDelete = await readJson(
      await fetch(`${baseUrl}/api/v1/claims/${claimId}`, {
        method: 'DELETE',
        headers: authHeaders('other-token'),
      }),
    )
    assert.equal(otherUserDelete.status, 404)
  })
})

test('admin endpoints require verified profile role and expose claim review plus recovery actions', async () => {
  const harness = createHarness()
  await withServer(harness.app, async (baseUrl) => {
    const forbidden = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/claims`, {
        headers: authHeaders('user-token'),
      }),
    )
    assert.equal(forbidden.status, 403)

    const unauthenticated = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/claims`),
    )
    assert.equal(unauthenticated.status, 401)

    const listing = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/claims?page=1&limit=12`, {
        headers: authHeaders('admin-token'),
      }),
    )
    assert.equal(listing.status, 200)
    assert.equal(listing.body.data.claims[0].claimantName, 'Claimant')
    assert.equal(JSON.stringify(listing.body).includes(userId), false)

    const decision = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/claims/${claimId}/review`, {
        method: 'PATCH',
        headers: authHeaders('admin-token', true),
        body: JSON.stringify({
          decision: 'approved',
          reviewNote: 'Ownership verified.',
        }),
      }),
    )
    assert.equal(decision.status, 200)
    const reviewRpc = harness.calls.find((call) => call.functionName === 'review_item_claim')
    assert.equal(reviewRpc.actorId, adminId)
    assert.equal(reviewRpc.parameters.p_decision, 'approved')

    const recovery = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/claims/${claimId}/complete-recovery`, {
        method: 'POST',
        headers: authHeaders('admin-token', true),
        body: '{}',
      }),
    )
    assert.equal(recovery.status, 200)
    assert.ok(harness.calls.some((call) => call.functionName === 'complete_item_recovery'))
  })
})

test('claim admin review rejects privileged payload fields and sanitizes lifecycle conflicts', async () => {
  const harness = createHarness({
    rpcErrors: { review_item_claim: { code: '40001', message: 'secret state details' } },
  })
  await withServer(harness.app, async (baseUrl) => {
    const invalid = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/claims/${claimId}/review`, {
        method: 'PATCH',
        headers: authHeaders('admin-token', true),
        body: JSON.stringify({ decision: 'approved', reviewedBy: otherId }),
      }),
    )
    assert.equal(invalid.status, 400)

    const conflict = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/claims/${claimId}/review`, {
        method: 'PATCH',
        headers: authHeaders('admin-token', true),
        body: JSON.stringify({ decision: 'approved' }),
      }),
    )
    assert.equal(conflict.status, 409)
    assert.equal(JSON.stringify(conflict.body).includes('secret state details'), false)
  })
})

test('admin report list, detail, photo signing, moderation, and audit feed use protected routes', async () => {
  const harness = createHarness()
  await withServer(harness.app, async (baseUrl) => {
    const invalidId = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/reports/not-a-uuid`, {
        headers: authHeaders('admin-token'),
      }),
    )
    assert.equal(invalidId.status, 400)

    const listing = await readJson(
      await fetch(
        `${baseUrl}/api/v1/admin/reports?status=pending&type=found&page=1&limit=12`,
        { headers: authHeaders('admin-token') },
      ),
    )
    assert.equal(listing.status, 200)
    assert.equal(listing.body.data.reports[0].id, itemId)
    assert.match(
      listing.body.data.reports[0].photoUrl,
      /\/item-photos\/reports\/.+\?token=signed$/,
    )
    assert.equal(JSON.stringify(listing.body).includes('image_path'), false)
    assert.equal(JSON.stringify(listing.body).includes(item.owner_id), false)
    const reportQuery = harness.calls.find(
      (call) => call.table === 'owned_item_reports' && call.operation === 'select',
    )
    assert.ok(reportQuery.filters.some(([, column]) => column === 'moderation_status'))
    assert.ok(reportQuery.filters.some(([, column]) => column === 'report_type'))

    const detail = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/reports/${itemId}`, {
        headers: authHeaders('admin-token'),
      }),
    )
    assert.equal(detail.status, 200)
    assert.equal(detail.body.data.item.description, item.description)
    assert.equal(detail.body.data.item.views, 12)
    assert.equal(detail.body.data.item.photoUrl.includes('token=signed'), true)
    assert.equal(JSON.stringify(detail.body).includes('image_path'), false)
    assert.ok(harness.calls.some((call) => call.operation === 'create-signed-url'))

    const invalidModeration = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/reports/${itemId}/moderate`, {
        method: 'POST',
        headers: authHeaders('admin-token', true),
        body: JSON.stringify({ decision: 'approve', status: 'approved' }),
      }),
    )
    assert.equal(invalidModeration.status, 400)

    const approval = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/reports/${itemId}/moderate`, {
        method: 'POST',
        headers: authHeaders('admin-token', true),
        body: JSON.stringify({ decision: 'approve' }),
      }),
    )
    assert.equal(approval.status, 200)
    assert.equal(approval.body.data.moderationStatus, 'approved')
    assert.ok(
      harness.calls.some(
        (call) =>
          call.functionName === 'moderate_item_report' &&
          call.parameters.p_decision === 'approve',
      ),
    )

    const moderation = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/reports/${itemId}/moderate`, {
        method: 'POST',
        headers: authHeaders('admin-token', true),
        body: JSON.stringify({ decision: 'reject', reason: 'Inaccurate report.' }),
      }),
    )
    assert.equal(moderation.status, 200)
    assert.ok(
      harness.calls.some(
        (call) =>
          call.functionName === 'moderate_item_report' &&
          call.parameters.p_decision === 'reject',
      ),
    )

    const activity = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/activity?action=claim_status_changed`, {
        headers: authHeaders('admin-token'),
      }),
    )
    assert.equal(activity.status, 200)
    const activityRecord = activity.body.data.activities[0]
    assert.equal(activityRecord.item.id, itemId)
    assert.equal(activityRecord.item.title, item.title)
    assert.equal(activityRecord.item.category, item.category_name)
    assert.match(activityRecord.item.photoUrl, /token=signed/)
    assert.equal('description' in activityRecord.item, false)

    const reportActivity = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/activity?action=report_approved`, {
        headers: authHeaders('admin-token'),
      }),
    )
    assert.equal(reportActivity.status, 200)
    assert.equal(reportActivity.body.data.activities[0].item.title, item.title)
  })
})

test('administrator database failures remain sanitized', async () => {
  const harness = createHarness({
    queryErrors: {
      owned_item_reports: { code: 'XX000', message: 'private database stack trace' },
    },
  })
  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/reports`, {
        headers: authHeaders('admin-token'),
      }),
    )
    assert.equal(response.status, 503)
    assert.equal(JSON.stringify(response.body).includes('private database'), false)
  })
})

test('admin report view permission failures remain a service error instead of an empty queue', async () => {
  const harness = createHarness({
    queryErrors: {
      owned_item_reports: {
        code: '42501',
        message: 'permission denied for view',
      },
    },
  })

  await withServer(harness.app, async (baseUrl) => {
    const response = await readJson(
      await fetch(`${baseUrl}/api/v1/admin/reports`, {
        headers: authHeaders('admin-token'),
      }),
    )
    assert.equal(response.status, 503)
    assert.equal(response.body.success, false)
    assert.equal(Object.hasOwn(response.body, 'data'), false)
    assert.equal(JSON.stringify(response.body).includes('permission denied'), false)
  })
})
