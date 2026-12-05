import { sendFailure } from '../utils/apiResponse.js'

const applicationRoles = new Set(['user', 'admin'])

export function requireRole(...allowedRoles) {
  if (
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => !applicationRoles.has(role))
  ) {
    throw new TypeError('At least one valid application role is required.')
  }

  return async function authorizeRole(req, res, next) {
    if (!req.user?.id || !req.supabase) {
      return sendFailure(res, {
        statusCode: 401,
        message: 'Authentication is required.',
      })
    }

    let result
    try {
      result = await req.supabase
        .from('profiles')
        .select('role')
        .eq('id', req.user.id)
        .maybeSingle()
    } catch {
      return sendFailure(res, {
        statusCode: 503,
        message: 'Authorization service unavailable.',
      })
    }

    if (result?.error) {
      return sendFailure(res, {
        statusCode: 503,
        message: 'Authorization service unavailable.',
      })
    }

    const role = result?.data?.role
    if (!applicationRoles.has(role) || !allowedRoles.includes(role)) {
      return sendFailure(res, {
        statusCode: 403,
        message: 'You do not have permission to access this resource.',
      })
    }

    req.user.role = role
    return next()
  }
}

export const requireAdministrator = requireRole('admin')
