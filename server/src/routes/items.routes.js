import { Router } from 'express'
import { createItemsController } from '../controllers/items.controller.js'
import { createItemPhotoUploadMiddleware } from '../middleware/itemPhotoUpload.middleware.js'
import { requireRole } from '../middleware/requireRole.middleware.js'

function optionalAuthenticate(authenticate) {
  return (req, res, next) => {
    if (!req.get('authorization')) {
      return next()
    }
    return authenticate(req, res, next)
  }
}

export default function createItemsRoutes({
  authenticate,
  publicSupabaseClient,
  serviceRoleSupabaseClient,
}) {
  const router = Router()
  const controller = createItemsController({
    publicSupabaseClient,
    serviceRoleSupabaseClient,
  })
  const authenticateIfProvided = optionalAuthenticate(authenticate)
  const optionalPhotoUpload = createItemPhotoUploadMiddleware()
  const requiredPhotoUpload = createItemPhotoUploadMiddleware({ required: true })

  router.get('/items/mine', authenticate, controller.listMyItemReports)
  router.get('/items/mine/:itemId', authenticate, controller.getMyItemReport)
  router.patch('/items/:itemId', authenticate, controller.updateItemReport)
  router.get('/items', controller.listPublicItems)
  router.post(
    '/items/:itemId/views',
    authenticateIfProvided,
    controller.recordItemView,
  )
  router.put(
    '/items/:itemId/photo',
    authenticate,
    requiredPhotoUpload,
    controller.replaceItemPhoto,
  )
  router.delete('/items/:itemId/photo', authenticate, controller.removeItemPhoto)
  router.get('/items/:itemId', controller.getPublicItem)
  router.post(
    '/items',
    authenticate,
    requireRole('user', 'admin'),
    optionalPhotoUpload,
    controller.createItemReport,
  )

  return router
}
