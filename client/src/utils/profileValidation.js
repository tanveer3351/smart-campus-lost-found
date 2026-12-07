export const PROFILE_FIELD_LIMITS = Object.freeze({
  fullName: 120,
  studentId: 40,
  faculty: 100,
  phone: 40,
})

const PHONE_ALLOWED_CHARACTERS = /^\+?[\d\s()-]+$/
const EDITABLE_PROFILE_FIELDS = new Set([
  'fullName',
  'studentId',
  'faculty',
  'phone',
])

export function getEditableProfileValues(profile = {}) {
  const source = profile && typeof profile === 'object' ? profile : {}
  return {
    fullName: typeof source.fullName === 'string' ? source.fullName : '',
    studentId: typeof source.studentId === 'string' ? source.studentId : '',
    faculty: typeof source.faculty === 'string' ? source.faculty : '',
    phone: typeof source.phone === 'string' ? source.phone : '',
  }
}

export function validateProfileFields(input = {}) {
  const source = input && typeof input === 'object' ? input : {}
  const fullName =
    typeof source.fullName === 'string' ? source.fullName.trim() : ''
  const studentId =
    typeof source.studentId === 'string' ? source.studentId.trim() : ''
  const faculty =
    typeof source.faculty === 'string' ? source.faculty.trim() : ''
  const phone = typeof source.phone === 'string' ? source.phone.trim() : ''
  const errors = {}

  if (
    Object.keys(source).some((field) => !EDITABLE_PROFILE_FIELDS.has(field))
  ) {
    errors.general = 'Only supported profile fields can be changed.'
  }

  if (!fullName) {
    errors.fullName = 'Enter your full name.'
  } else if (fullName.length > PROFILE_FIELD_LIMITS.fullName) {
    errors.fullName = `Full name must be ${PROFILE_FIELD_LIMITS.fullName} characters or fewer.`
  }

  if (!studentId) {
    errors.studentId = 'Enter your Campus/Student ID.'
  } else if (studentId.length > PROFILE_FIELD_LIMITS.studentId) {
    errors.studentId = `Campus/Student ID must be ${PROFILE_FIELD_LIMITS.studentId} characters or fewer.`
  }

  if (!faculty) {
    errors.faculty = 'Select your faculty.'
  } else if (faculty.length > PROFILE_FIELD_LIMITS.faculty) {
    errors.faculty = `Faculty must be ${PROFILE_FIELD_LIMITS.faculty} characters or fewer.`
  }

  if (phone) {
    const digitCount = phone.replace(/\D/g, '').length
    if (
      phone.length > PROFILE_FIELD_LIMITS.phone ||
      !PHONE_ALLOWED_CHARACTERS.test(phone) ||
      digitCount < 7 ||
      digitCount > 15
    ) {
      errors.phone =
        'Enter a phone number using 7 to 15 digits, with an optional leading +.'
    }
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    values: {
      fullName,
      studentId,
      faculty,
      phone: phone || null,
    },
  }
}
