import { Router } from 'express'
import { confirmAdministratorAccess } from '../controllers/admin.controller.js'
import {
  completeAdminRecovery,
  getAdminReport,
  listAdminActivity,
  listAdminClaims,
  listAdminReports,
  moderateAdminReport,
  reviewAdminClaim,
} from '../controllers/adminWorkflow.controller.js'
import { requireAdministrator } from '../middleware/requireRole.middleware.js'

export default function createAdminRoutes({ authenticate }) {
  const router = Router()

  router.get(
    '/admin/access-check',
    authenticate,
    requireAdministrator,
    confirmAdministratorAccess,
  )
  router.get(
    '/admin/claims',
    authenticate,
    requireAdministrator,
    listAdminClaims,
  )
  router.patch(
    '/admin/claims/:claimId/review',
    authenticate,
    requireAdministrator,
    reviewAdminClaim,
  )
  router.post(
    '/admin/claims/:claimId/complete-recovery',
    authenticate,
    requireAdministrator,
    completeAdminRecovery,
  )
  router.get(
    '/admin/reports',
    authenticate,
    requireAdministrator,
    listAdminReports,
  )
  router.get(
    '/admin/reports/:itemId',
    authenticate,
    requireAdministrator,
    getAdminReport,
  )
  router.post(
    '/admin/reports/:itemId/moderate',
    authenticate,
    requireAdministrator,
    moderateAdminReport,
  )
  router.get(
    '/admin/activity',
    authenticate,
    requireAdministrator,
    listAdminActivity,
  )

  return router
}
