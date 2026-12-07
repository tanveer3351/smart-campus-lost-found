import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProfileService } from '../src/services/profile/profileService.js'
import { getDashboardProfilePresentation } from '../src/utils/dashboardProfile.js'
import {
  getEditableProfileValues,
  PROFILE_FIELD_LIMITS,
  validateProfileFields,
} from '../src/utils/profileValidation.js'

const validProfile = {
  fullName: '  Campus User  ',
  studentId: ' SC-1234 ',
  faculty: 'cs',
  phone: ' +1 555 123 4567 ',
}

function createProfileClient({
  user = { id: 'auth-user-1' },
  result = {
    data: {
      id: 'auth-user-1',
      full_name: 'Campus User',
      student_id: 'SC-1234',
      faculty: 'cs',
      phone: '+1 555 123 4567',
    },
    error: null,
  },
} = {}) {
  const calls = []
  const client = {
    auth: {
      async getUser() {
        calls.push({ method: 'getUser' })
        return { data: { user }, error: null }
      },
    },
    from(table) {
      calls.push({ method: 'from', table })
      return {
        update(values) {
          calls.push({ method: 'update', values })
          return {
            eq(column, value) {
              calls.push({ method: 'eq', column, value })
              return {
                select(columns) {
                  calls.push({ method: 'select', columns })
                  return {
                    async single() {
                      calls.push({ method: 'single' })
                      return result
                    },
                  }
                },
              }
            },
          }
        },
      }
    },
  }
  return { calls, client }
}

test('validates required profile fields, schema lengths, and optional phone format', () => {
  assert.deepEqual(
    getEditableProfileValues({
      fullName: 'Campus User',
      studentId: 'SC-1234',
      faculty: 'cs',
      phone: null,
      role: 'user',
    }),
    {
      fullName: 'Campus User',
      studentId: 'SC-1234',
      faculty: 'cs',
      phone: '',
    },
  )

  const valid = validateProfileFields(validProfile)
  assert.equal(valid.isValid, true)
  assert.deepEqual(valid.values, {
    fullName: 'Campus User',
    studentId: 'SC-1234',
    faculty: 'cs',
    phone: '+1 555 123 4567',
  })

  assert.equal(
    validateProfileFields({ ...validProfile, fullName: ' ' }).errors.fullName,
    'Enter your full name.',
  )
  assert.match(
    validateProfileFields({
      ...validProfile,
      studentId: 'x'.repeat(PROFILE_FIELD_LIMITS.studentId + 1),
    }).errors.studentId,
    /40 characters or fewer/,
  )
  assert.match(
    validateProfileFields({ ...validProfile, phone: 'not a phone' }).errors.phone,
    /7 to 15 digits/,
  )
  assert.equal(
    validateProfileFields({ ...validProfile, phone: '' }).values.phone,
    null,
  )
  assert.equal(
    validateProfileFields({ ...validProfile, role: 'admin' }).isValid,
    false,
  )
  assert.equal(
    validateProfileFields({ ...validProfile, id: 'another-user' }).isValid,
    false,
  )
})

test('updates only the authenticated user profile using the editable-field allowlist', async () => {
  const { calls, client } = createProfileClient()
  const service = createProfileService(client)

  assert.deepEqual(await service.updateCurrentProfile(validProfile), {
    fullName: 'Campus User',
    studentId: 'SC-1234',
    faculty: 'cs',
    phone: '+1 555 123 4567',
  })
  assert.deepEqual(calls, [
    { method: 'getUser' },
    { method: 'from', table: 'profiles' },
    {
      method: 'update',
      values: {
        full_name: 'Campus User',
        student_id: 'SC-1234',
        faculty: 'cs',
        phone: '+1 555 123 4567',
      },
    },
    { method: 'eq', column: 'id', value: 'auth-user-1' },
    { method: 'select', columns: 'id, full_name, student_id, faculty, phone' },
    { method: 'single' },
  ])
  assert.equal(
    Object.hasOwn(calls.find((call) => call.method === 'update').values, 'role'),
    false,
  )
})

test('rejects privileged-field attempts, duplicate IDs, and database failures safely', async () => {
  const invalid = createProfileClient()
  await assert.rejects(
    createProfileService(invalid.client).updateCurrentProfile({
      ...validProfile,
      role: 'admin',
    }),
    (error) => error.code === 'INVALID_PROFILE',
  )
  assert.deepEqual(invalid.calls, [])

  const duplicate = createProfileClient({
    result: {
      data: null,
      error: {
        code: '23505',
        message: 'SECRET duplicate key detail',
        constraint: 'profiles_student_id_key',
      },
    },
  })
  await assert.rejects(
    createProfileService(duplicate.client).updateCurrentProfile(validProfile),
    (error) => {
      assert.equal(error.code, 'DUPLICATE_STUDENT_ID')
      assert.equal(error.message, 'That Campus/Student ID is already in use.')
      assert.doesNotMatch(error.message, /SECRET/)
      return true
    },
  )

  const failed = createProfileClient({
    result: {
      data: null,
      error: { code: 'XX000', message: 'SECRET database detail' },
    },
  })
  await assert.rejects(
    createProfileService(failed.client).updateCurrentProfile(validProfile),
    (error) => {
      assert.equal(error.code, 'PROFILE_UPDATE_FAILED')
      assert.doesNotMatch(error.message, /SECRET/)
      return true
    },
  )
})

test('dashboard profile presentation handles account loading, profile errors, and missing fields', () => {
  assert.deepEqual(
    getDashboardProfilePresentation({ authLoading: true }),
    {
      detail: 'Restoring session...',
      email: 'Email unavailable',
      initials: 'U',
      isLoading: true,
      name: 'Loading account...',
    },
  )

  assert.deepEqual(
    getDashboardProfilePresentation({
      user: { email: 'person@example.test' },
      profile: { fullName: null, studentId: null, faculty: null },
    }),
    {
      detail: 'Profile information unavailable',
      email: 'person@example.test',
      initials: 'P',
      isLoading: false,
      name: 'person@example.test',
    },
  )

  assert.deepEqual(
    getDashboardProfilePresentation({
      user: { email: 'person@example.test' },
      profile: { fullName: 'Campus User', studentId: 'SC-1234' },
      error: 'Profile refresh failed.',
    }),
    {
      detail: 'Profile unavailable',
      email: 'person@example.test',
      initials: 'CU',
      isLoading: false,
      name: 'Campus User',
    },
  )
})
