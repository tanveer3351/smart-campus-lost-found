import { sendSuccess } from '../utils/apiResponse.js'

export function confirmAdministratorAccess(_req, res) {
  return sendSuccess(res, {
    message: 'Administrator access confirmed.',
    data: {
      authorized: true,
    },
  })
}
