export const MIN_PASSWORD_LENGTH = 8

export function isValidAuthEmail(email) {
  return (
    typeof email === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  )
}

export function getLoginVerificationResendEmail(error, email) {
  if (error?.code !== 'EMAIL_NOT_CONFIRMED' || !isValidAuthEmail(email)) {
    return ''
  }
  return email.trim()
}

export function validateLoginCredentials({ email, password }) {
  const errors = {}
  const normalizedEmail = typeof email === 'string' ? email.trim() : ''

  if (!normalizedEmail) {
    errors.email = 'Enter your email address.'
  } else if (!isValidAuthEmail(normalizedEmail)) {
    errors.email = 'Enter a valid email address.'
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.password = 'Enter your password.'
  }

  return errors
}

export function validateRegistrationDetails({
  fullName,
  studentId,
  email,
  faculty,
  phone,
  password,
}) {
  const errors = {}
  const normalizedName = typeof fullName === 'string' ? fullName.trim() : ''
  const normalizedStudentId =
    typeof studentId === 'string' ? studentId.trim() : ''
  const normalizedEmail = typeof email === 'string' ? email.trim() : ''
  const normalizedFaculty = typeof faculty === 'string' ? faculty.trim() : ''
  const normalizedPhone = typeof phone === 'string' ? phone.trim() : ''

  if (!normalizedName) {
    errors.name = 'Enter your full name.'
  } else if (normalizedName.length > 120) {
    errors.name = 'Your full name must be 120 characters or fewer.'
  }

  if (!normalizedStudentId) {
    errors.student_id = 'Enter your student ID.'
  } else if (normalizedStudentId.length > 40) {
    errors.student_id = 'Your student ID must be 40 characters or fewer.'
  }

  if (!normalizedEmail) {
    errors.email = 'Enter your email address.'
  } else if (!isValidAuthEmail(normalizedEmail)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!normalizedFaculty) {
    errors.faculty = 'Select your faculty.'
  } else if (normalizedFaculty.length > 100) {
    errors.faculty = 'Your department or faculty must be 100 characters or fewer.'
  }

  if (normalizedPhone.length > 40) {
    errors.phone = 'Your phone number must be 40 characters or fewer.'
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.password = 'Enter a password.'
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  }

  return errors
}
