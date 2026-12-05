import env from '../config/env.js'
import { sendFailure } from '../utils/apiResponse.js'

function errorMiddleware(error, _req, res, next) {
  if (res.headersSent) {
    return next(error)
  }

  const isMalformedJson =
    error.type === 'entity.parse.failed' && error.status === 400
  const errorStatus = Number.isInteger(error.statusCode)
    ? error.statusCode
    : error.status
  const statusCode = isMalformedJson
    ? 400
    : Number.isInteger(errorStatus) && errorStatus >= 400 && errorStatus < 500
      ? errorStatus
      : 500
  const message = isMalformedJson
    ? 'Malformed JSON request body.'
    : statusCode >= 500
      ? 'Internal server error.'
      : error.message || 'Request failed.'
  const details =
    env.nodeEnv === 'development'
      ? isMalformedJson
        ? 'Request body must contain valid JSON.'
        : error.message
      : undefined

  return sendFailure(res, { statusCode, message, details })
}

export default errorMiddleware
