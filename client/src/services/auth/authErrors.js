export class AuthOperationError extends Error {
  constructor(message, code = 'AUTH_OPERATION_FAILED') {
    super(message)
    this.name = 'AuthOperationError'
    this.code = code
  }
}

export function toAuthOperationError(error, operation) {
  if (error instanceof AuthOperationError) {
    return error
  }

  const code = typeof error?.code === 'string' ? error.code.toLowerCase() : ''
  const status = Number(error?.status)

  if (code === 'invalid_credentials' || (operation === 'login' && status === 400)) {
    return new AuthOperationError(
      'The email or password is incorrect.',
      'INVALID_CREDENTIALS',
    )
  }

  if (code === 'email_not_confirmed') {
    return new AuthOperationError(
      'Confirm your email address before signing in.',
      'EMAIL_NOT_CONFIRMED',
    )
  }

  if (['user_already_exists', 'email_exists'].includes(code)) {
    return new AuthOperationError(
      'An account with this email already exists.',
      'ACCOUNT_EXISTS',
    )
  }

  if (['weak_password', 'password_too_short'].includes(code)) {
    return new AuthOperationError(
      'Choose a stronger password and try again.',
      'WEAK_PASSWORD',
    )
  }

  if (code === 'email_address_invalid') {
    return new AuthOperationError(
      'Enter a valid email address.',
      'INVALID_EMAIL',
    )
  }

  if (
    ['over_email_send_rate_limit', 'over_request_rate_limit'].includes(code) ||
    status === 429
  ) {
    return new AuthOperationError(
      'Too many authentication attempts. Please wait and try again.',
      'RATE_LIMITED',
    )
  }

  if (code === 'signup_disabled') {
    return new AuthOperationError(
      'New account registration is currently unavailable.',
      'SIGNUP_DISABLED',
    )
  }

  return new AuthOperationError(
    operation === 'register'
      ? 'Unable to create your account right now. Please try again.'
      : operation === 'logout'
        ? 'Unable to sign out right now. Please try again.'
        : operation === 'restore'
          ? 'Unable to restore your saved session. Please try again.'
          : 'Unable to complete sign-in right now. Please try again.',
    'AUTH_OPERATION_FAILED',
  )
}
