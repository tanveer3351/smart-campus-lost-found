import { sendFailure, sendSuccess } from '../utils/apiResponse.js'

const applicationRoles = new Set(['user', 'admin'])

export async function getCurrentUser(req, res) {
  let result
  try {
    result = await req.supabase
      .from('profiles')
      .select('full_name, student_id, faculty, phone, role')
      .eq('id', req.user.id)
      .maybeSingle()
  } catch {
    return sendFailure(res, {
      statusCode: 503,
      message: 'Profile service unavailable.',
    })
  }

  if (result?.error) {
    return sendFailure(res, {
      statusCode: 503,
      message: 'Profile service unavailable.',
    })
  }

  if (!result?.data) {
    return sendFailure(res, {
      statusCode: 404,
      message: 'Profile not found.',
    })
  }

  if (!applicationRoles.has(result.data.role)) {
    return sendFailure(res, {
      statusCode: 403,
      message: 'Profile access is not authorized.',
    })
  }

  return sendSuccess(res, {
    message: 'Authenticated user profile retrieved.',
    data: {
      user: {
        id: req.user.id,
        email: req.user.email,
      },
      profile: {
        fullName: result.data.full_name,
        studentId: result.data.student_id,
        faculty: result.data.faculty,
        phone: result.data.phone,
        role: result.data.role,
      },
    },
  })
}
