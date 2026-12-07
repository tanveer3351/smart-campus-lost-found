export function sendSuccess(res, { statusCode = 200, message, data }) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  })
}

export function sendFailure(res, { statusCode = 500, message, details }) {
  const response = {
    success: false,
    message,
  }

  if (details !== undefined) {
    response.details = details
  }

  return res.status(statusCode).json(response)
}
