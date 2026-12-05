const ERROR_CODES_BY_STATUS = new Map([
  [400, 'BAD_REQUEST'],
  [401, 'UNAUTHENTICATED'],
  [403, 'FORBIDDEN'],
  [404, 'NOT_FOUND'],
  [409, 'CONFLICT'],
  [422, 'VALIDATION_ERROR'],
  [429, 'RATE_LIMITED'],
])

const DEFAULT_MESSAGES_BY_STATUS = new Map([
  [400, 'The request could not be completed.'],
  [401, 'Authentication is required or has expired.'],
  [403, 'You do not have permission to perform this action.'],
  [404, 'The requested resource was not found.'],
  [409, 'The request conflicts with the current resource state.'],
  [422, 'The submitted data could not be accepted.'],
  [429, 'Too many requests. Please try again later.'],
])

export class ApiError extends Error {
  constructor(message, { status = null, code = 'API_ERROR' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function getHttpErrorCode(status) {
  if (ERROR_CODES_BY_STATUS.has(status)) {
    return ERROR_CODES_BY_STATUS.get(status)
  }
  return status >= 500 ? 'SERVER_ERROR' : 'HTTP_ERROR'
}

export function getSafeHttpErrorMessage(status, responseBody) {
  if (status >= 500) {
    return 'The server could not complete the request.'
  }

  const serverMessage = responseBody?.message
  if (typeof serverMessage === 'string' && serverMessage.trim().length > 0) {
    return serverMessage.trim().slice(0, 500)
  }

  return (
    DEFAULT_MESSAGES_BY_STATUS.get(status) ||
    'The request could not be completed.'
  )
}
