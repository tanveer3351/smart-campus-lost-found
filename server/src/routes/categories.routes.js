import { Router } from 'express'
import {
  createAdminCategory,
  listAdminCategories,
  listCategories,
  updateAdminCategory,
} from '../controllers/categories.controller.js'
import { requireAdministrator } from '../middleware/requireRole.middleware.js'

export default function createCategoriesRoutes({
  authenticate,
  publicSupabaseClient,
}) {
  const router = Router()

  router.get('/categories', (_req, res) =>
    listCategories(res, publicSupabaseClient),
  )
  router.get(
    '/admin/categories',
    authenticate,
    requireAdministrator,
    listAdminCategories,
  )
  router.post(
    '/admin/categories',
    authenticate,
    requireAdministrator,
    createAdminCategory,
  )
  router.patch(
    '/admin/categories/:categoryId',
    authenticate,
    requireAdministrator,
    updateAdminCategory,
  )

  return router
}
