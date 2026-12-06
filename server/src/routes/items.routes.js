import { Router } from 'express'
import { createItemsController } from '../controllers/items.controller.js'
import { createItemPhotoUploadMiddleware } from '../middleware/itemPhotoUpload.middleware.js'

export default function createItemsRoutes({
  authenticate,
  publicSupabaseClient,
}) {
  const router = Router()
  const controller = createItemsController({ publicSupabaseClient })
  const optionalPhotoUpload = createItemPhotoUploadMiddleware()
  const requiredPhotoUpload = createItemPhotoUploadMiddleware({ required: true })

  router.get('/items/mine', authenticate, controller.listMyItemReports)
  router.get('/items/mine/:itemId', authenticate, controller.getMyItemReport)
  router.patch('/items/:itemId', authenticate, controller.updateItemReport)
  router.get('/items', controller.listPublicItems)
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
    optionalPhotoUpload,
    controller.createItemReport,
  )

  return router
}
