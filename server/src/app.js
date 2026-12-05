import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import env from './config/env.js'
import errorMiddleware from './middleware/error.middleware.js'
import notFoundMiddleware from './middleware/notFound.middleware.js'
import healthRoutes from './routes/health.routes.js'

const app = express()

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

app.use(helmet())
app.use(cors(corsOptions))
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: false, limit: '1mb' }))

app.use('/api/v1', healthRoutes)

app.use(notFoundMiddleware)
app.use(errorMiddleware)

export default app
