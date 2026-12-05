import { Router } from 'express'
import { confirmAdministratorAccess } from '../controllers/admin.controller.js'
import { requireAdministrator } from '../middleware/requireRole.middleware.js'

export default function createAdminRoutes({ authenticate }) {
  const router = Router()

  router.get(
    '/admin/access-check',
    authenticate,
    requireAdministrator,
    confirmAdministratorAccess,
  )

  return router
}
