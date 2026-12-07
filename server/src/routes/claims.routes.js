import { Router } from 'express'
import { createClaimsController } from '../controllers/claims.controller.js'

export default function createClaimsRoutes({ authenticate }) {
  const router = Router()
  const controller = createClaimsController()

  router.get('/claims/mine/summary', authenticate, controller.getMyClaimSummary)
  router.get('/claims/mine', authenticate, controller.listMyClaims)
  router.post('/claims', authenticate, controller.createClaim)
  router.patch(
    '/claims/:claimId/respond',
    authenticate,
    controller.respondToClaimRequest,
  )
  router.delete('/claims/:claimId', authenticate, controller.withdrawClaim)

  return router
}
