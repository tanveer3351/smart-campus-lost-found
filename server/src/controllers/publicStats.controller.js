import { sendFailure, sendSuccess } from '../utils/apiResponse.js'

export function createPublicStatsController({
  serviceRoleSupabaseClient,
  logger = console,
}) {
  if (typeof serviceRoleSupabaseClient?.from !== 'function') {
    throw new TypeError('A server-side Supabase service-role client is required.')
  }

  async function getActiveUserCount(_req, res) {
    let result
    try {
      result = await serviceRoleSupabaseClient
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'user')
    } catch (error) {
      logger.error('Active-user statistics query failed', {
        reason: 'request_failure',
        errorType: error instanceof Error ? error.name : 'UnknownError',
        code: error?.code ?? null,
      })
      return sendFailure(res, {
        statusCode: 503,
        message: 'User statistics are temporarily unavailable.',
      })
    }

    if (result?.error || !Number.isSafeInteger(result?.count)) {
      logger.error('Active-user statistics query failed', {
        reason: result?.error ? 'database_error' : 'invalid_count',
        status: result?.status ?? null,
        code: result?.error?.code ?? null,
      })
      return sendFailure(res, {
        statusCode: 503,
        message: 'User statistics are temporarily unavailable.',
      })
    }

    return sendSuccess(res, {
      message: 'Registered user count retrieved.',
      data: { count: result.count },
    })
  }

  return { getActiveUserCount }
}
