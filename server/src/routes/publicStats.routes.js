import { Router } from 'express'
import { createPublicStatsController } from '../controllers/publicStats.controller.js'

export default function createPublicStatsRoutes({ serviceRoleSupabaseClient }) {
  const router = Router()
  const controller = createPublicStatsController({ serviceRoleSupabaseClient })

  router.get('/stats/active-users', controller.getActiveUserCount)

  return router
}
