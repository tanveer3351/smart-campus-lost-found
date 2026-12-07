import { Router } from 'express'
import { getCurrentUser } from '../controllers/auth.controller.js'

export default function createAuthRoutes({ authenticate }) {
  const router = Router()

  router.get('/auth/me', authenticate, getCurrentUser)

  return router
}
