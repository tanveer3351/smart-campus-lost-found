import { sendFailure } from '../utils/apiResponse.js'

function isAuthenticationRejection(error) {
  const status = Number(error?.status)
  return status >= 400 && status < 500 && status !== 429
}

export function createAuthMiddleware({
  supabaseAuthClient,
  createUserSupabaseClient,
}) {
  if (typeof supabaseAuthClient?.auth?.getUser !== 'function') {
    throw new TypeError('A Supabase Auth client is required.')
  }
  if (typeof createUserSupabaseClient !== 'function') {
    throw new TypeError('A user-scoped Supabase client factory is required.')
  }

  return async function authenticate(req, res, next) {
    const authorization = req.get('authorization')
    const bearerToken =
      typeof authorization === 'string'
        ? /^Bearer\s+(\S+)$/i.exec(authorization)?.[1]
        : undefined

    if (!bearerToken) {
      return sendFailure(res, {
        statusCode: 401,
        message: 'A valid Bearer token is required.',
      })
    }

    let result
    try {
      result = await supabaseAuthClient.auth.getUser(bearerToken)
    } catch {
      return sendFailure(res, {
        statusCode: 503,
        message: 'Authentication service unavailable.',
      })
    }

    if (result?.error) {
      return sendFailure(res, {
        statusCode: isAuthenticationRejection(result.error) ? 401 : 503,
        message: isAuthenticationRejection(result.error)
          ? 'The access token is invalid or expired.'
          : 'Authentication service unavailable.',
      })
    }

    const verifiedUser = result?.data?.user
    if (typeof verifiedUser?.id !== 'string' || verifiedUser.id.length === 0) {
      return sendFailure(res, {
        statusCode: 401,
        message: 'The access token is invalid or expired.',
      })
    }

    req.user = {
      id: verifiedUser.id,
      email: typeof verifiedUser.email === 'string' ? verifiedUser.email : null,
    }
    req.supabase = createUserSupabaseClient(bearerToken)

    return next()
  }
}
