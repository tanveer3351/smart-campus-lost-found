import env from '../config/env.js'
import { sendSuccess } from '../utils/apiResponse.js'

function getHealth(_req, res) {
  return sendSuccess(res, {
    message: 'Backend is running.',
    data: {
      environment: env.nodeEnv,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  })
}

export default getHealth
