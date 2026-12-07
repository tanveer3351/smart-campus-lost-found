import { validateProfileFields } from '../../utils/profileValidation.js'

const PROFILE_COLUMNS = 'id, full_name, student_id, faculty, phone'

export class ProfileServiceError extends Error {
  constructor(message, code = 'PROFILE_UPDATE_FAILED') {
    super(message)
    this.name = 'ProfileServiceError'
    this.code = code
  }
}

function mapProfile(row) {
  return {
    fullName: row.full_name,
    studentId: row.student_id,
    faculty: row.faculty,
    phone: row.phone,
  }
}

export function createProfileService(client) {
  async function updateCurrentProfile(input) {
    if (
      typeof client?.auth?.getUser !== 'function' ||
      typeof client.from !== 'function'
    ) {
      throw new ProfileServiceError(
        'Profile updates are not configured. Please contact support.',
        'PROFILE_SERVICE_NOT_CONFIGURED',
      )
    }

    const validation = validateProfileFields(input)
    if (!validation.isValid) {
      throw new ProfileServiceError(
        'Check the highlighted profile fields and try again.',
        'INVALID_PROFILE',
      )
    }

    let userId
    try {
      const { data, error } = await client.auth.getUser()
      if (error || typeof data?.user?.id !== 'string') {
        throw new ProfileServiceError(
          'Your session could not be verified. Please sign in again.',
          'UNAUTHENTICATED',
        )
      }
      userId = data.user.id

      const { data: row, error: updateError } = await client
        .from('profiles')
        .update({
          full_name: validation.values.fullName,
          student_id: validation.values.studentId,
          faculty: validation.values.faculty,
          phone: validation.values.phone,
        })
        .eq('id', userId)
        .select(PROFILE_COLUMNS)
        .single()

      if (updateError) {
        if (updateError.code === '23505') {
          throw new ProfileServiceError(
            'That Campus/Student ID is already in use.',
            'DUPLICATE_STUDENT_ID',
          )
        }
        if (updateError.code === 'PGRST116') {
          throw new ProfileServiceError(
            'Your profile could not be found. Sign out and sign in again.',
            'PROFILE_NOT_FOUND',
          )
        }
        throw new ProfileServiceError(
          'Unable to save your profile changes. Please try again.',
        )
      }

      if (!row || row.id !== userId) {
        throw new ProfileServiceError(
          'Unable to verify the saved profile. Please refresh and try again.',
        )
      }

      return mapProfile(row)
    } catch (error) {
      if (error instanceof ProfileServiceError) {
        throw error
      }
      throw new ProfileServiceError(
        'Unable to save your profile changes. Please try again.',
      )
    }
  }

  return { updateCurrentProfile }
}
