import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClaimsApiService } from '../src/services/api/claimsService.js'
import {
  createAdminApiService,
} from '../src/services/api/adminService.js'

test('claimant API service authenticates requests and encodes claim IDs', async () => {
  const calls = []
  const client = {
    get(path, options) {
      calls.push({ method: 'GET', path, options })
      return Promise.resolve({})
    },
    post(path, body, options) {
      calls.push({ method: 'POST', path, body, options })
      return Promise.resolve({})
    },
    patch(path, body, options) {
      calls.push({ method: 'PATCH', path, body, options })
      return Promise.resolve({})
    },
    delete(path, options) {
      calls.push({ method: 'DELETE', path, options })
      return Promise.resolve({})
    },
  }
  const service = createClaimsApiService(client)
  const controller = new AbortController()
  await service.getMyClaimSummary({ signal: controller.signal })
  await service.listMyClaims(
    { page: 2, limit: 12, status: 'needs_information' },
    { signal: controller.signal },
  )
  await service.submitClaim({ itemId: 'item-id', details: 'Evidence' })
  await service.respondToClaim('claim/id', { details: 'More evidence' })
  await service.withdrawClaim('claim/id')

  assert.deepEqual(calls, [
    {
      method: 'GET',
      path: 'claims/mine/summary',
      options: { auth: true, signal: controller.signal },
    },
    {
      method: 'GET',
      path: 'claims/mine',
      options: {
        auth: true,
        signal: controller.signal,
        query: { page: 2, limit: 12, status: 'needs_information' },
      },
    },
    {
      method: 'POST',
      path: 'claims',
      body: { itemId: 'item-id', details: 'Evidence' },
      options: { auth: true },
    },
    {
      method: 'PATCH',
      path: 'claims/claim%2Fid/respond',
      body: { details: 'More evidence' },
      options: { auth: true },
    },
    {
      method: 'DELETE',
      path: 'claims/claim%2Fid',
      options: { auth: true },
    },
  ])
})

test('admin API service uses authenticated moderation, claim, recovery, and audit endpoints', async () => {
  const calls = []
  const client = {
    get(path, options) {
      calls.push({ method: 'GET', path, options })
      return Promise.resolve({})
    },
    post(path, body, options) {
      calls.push({ method: 'POST', path, body, options })
      return Promise.resolve({})
    },
    patch(path, body, options) {
      calls.push({ method: 'PATCH', path, body, options })
      return Promise.resolve({})
    },
  }
  const controller = new AbortController()
  const service = createAdminApiService(client)
  await service.listAdminClaims(
    { page: 1, limit: 12, status: 'pending' },
    { signal: controller.signal },
  )
  await service.reviewAdminClaim('claim/id', { decision: 'approved' })
  await service.completeItemRecovery('claim/id')
  await service.listAdminReports({ status: 'flagged' })
  await service.getAdminReport('report/id')
  await service.moderateAdminReport('report/id', { decision: 'reject', reason: 'Reason' })
  await service.listAdminActivity({ action: 'recovery_completed' })

  assert.deepEqual(calls, [
    {
      method: 'GET',
      path: 'admin/claims',
      options: {
        auth: true,
        signal: controller.signal,
        query: { page: 1, limit: 12, status: 'pending' },
      },
    },
    {
      method: 'PATCH',
      path: 'admin/claims/claim%2Fid/review',
      body: { decision: 'approved' },
      options: { auth: true, signal: undefined },
    },
    {
      method: 'POST',
      path: 'admin/claims/claim%2Fid/complete-recovery',
      body: {},
      options: { auth: true, signal: undefined },
    },
    {
      method: 'GET',
      path: 'admin/reports',
      options: { auth: true, signal: undefined, query: { status: 'flagged' } },
    },
    {
      method: 'GET',
      path: 'admin/reports/report%2Fid',
      options: { auth: true, signal: undefined },
    },
    {
      method: 'POST',
      path: 'admin/reports/report%2Fid/moderate',
      body: { decision: 'reject', reason: 'Reason' },
      options: { auth: true, signal: undefined },
    },
    {
      method: 'GET',
      path: 'admin/activity',
      options: {
        auth: true,
        signal: undefined,
        query: { action: 'recovery_completed' },
      },
    },
  ])
})
