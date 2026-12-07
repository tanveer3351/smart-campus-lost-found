import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import env from './config/env.js'
import {
  createUserSupabaseClient,
  supabaseAuthClient,
  supabasePublicClient,
  supabaseServiceRoleClient,
} from './config/supabase.js'
import { createAuthMiddleware } from './middleware/auth.middleware.js'
import errorMiddleware from './middleware/error.middleware.js'
import notFoundMiddleware from './middleware/notFound.middleware.js'
import createAdminRoutes from './routes/admin.routes.js'
import createAuthRoutes from './routes/auth.routes.js'
import createClaimsRoutes from './routes/claims.routes.js'
import createCategoriesRoutes from './routes/categories.routes.js'
import createItemsRoutes from './routes/items.routes.js'
import createPublicStatsRoutes from './routes/publicStats.routes.js'
import healthRoutes from './routes/health.routes.js'

const corsOptions = {
  origin(origin, callback) {
    if (!origin || origin === env.clientOrigin) {
      return callback(null, true)
    }

    const error = new Error('Origin is not allowed by CORS.')
    error.statusCode = 403
    return callback(error)
  },
}

export function createApp({
  authClient = supabaseAuthClient,
  userSupabaseClientFactory = createUserSupabaseClient,
  publicSupabaseClient = supabasePublicClient,
  serviceRoleSupabaseClient = supabaseServiceRoleClient,
} = {}) {
  const app = express()
  const authenticate = createAuthMiddleware({
    supabaseAuthClient: authClient,
    createUserSupabaseClient: userSupabaseClientFactory,
  })

  app.use(helmet())
  app.use(cors(corsOptions))
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: false, limit: '1mb' }))

  app.use('/api/v1', healthRoutes)
  app.use(
    '/api/v1',
    createPublicStatsRoutes({ serviceRoleSupabaseClient }),
  )
  app.use('/api/v1', createAuthRoutes({ authenticate }))
  app.use('/api/v1', createAdminRoutes({ authenticate }))
  app.use(
    '/api/v1',
    createCategoriesRoutes({ authenticate, publicSupabaseClient }),
  )
  app.use('/api/v1', createClaimsRoutes({ authenticate }))
  app.use(
    '/api/v1',
    createItemsRoutes({
      authenticate,
      publicSupabaseClient,
      serviceRoleSupabaseClient,
    }),
  )

  app.use(notFoundMiddleware)
  app.use(errorMiddleware)

  return app
}

const app = createApp()

export default app
