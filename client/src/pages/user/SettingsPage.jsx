import { useEffect, useState } from 'react'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import useAuth from '../../hooks/useAuth.js'
import { getDashboardProfilePresentation } from '../../utils/dashboardProfile.js'
import { UNIVERSITY_FACULTIES } from '../../data/universityFaculties.js'
import {
  getEditableProfileValues,
  PROFILE_FIELD_LIMITS,
  validateProfileFields,
} from '../../utils/profileValidation.js'
import '../../styles/profile-page.css'

function getFacultySelection(faculty = '') {
  if (!faculty) {
    return ''
  }
  return UNIVERSITY_FACULTIES.some(([value]) => value === faculty)
    ? faculty
    : 'other'
}

function SettingsPage() {
  useDashboardPageMetadata('Profile | Smart Campus Lost & Found', ['settings-page'])

  const {
    user,
    profile,
    profileLoading,
    error: profileError,
    refreshProfile,
    updateProfile,
  } = useAuth()
  const [profileForm, setProfileForm] = useState(null)
  const [facultySelection, setFacultySelection] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [status, setStatus] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [deleteValues, setDeleteValues] = useState({ password: '', reason: '' })
  const [deleteStatus, setDeleteStatus] = useState('')
  const accountPresentation = getDashboardProfilePresentation({ user, profile })
  const profileName = profile?.fullName?.trim() || 'Name not set'
  const phonePreview =
    typeof profileForm?.phone === 'string' ? profileForm.phone.trim() : ''
  useEffect(() => {
    setProfileForm(profile ? getEditableProfileValues(profile) : null)
    setFacultySelection(getFacultySelection(profile?.faculty))
  }, [profile])

  const updateField = (event) => {
    const { name, value } = event.target
    if (name === 'faculty') {
      setFacultySelection(value)
      setProfileForm((current) => ({
        ...current,
        faculty:
          value === 'other'
            ? current?.faculty &&
              !UNIVERSITY_FACULTIES.some(([facultyValue]) => facultyValue === current.faculty)
              ? current.faculty
              : ''
            : value,
      }))
    } else if (name === 'otherFaculty') {
      setProfileForm((current) => ({ ...current, faculty: value }))
    } else {
      setProfileForm((current) => ({ ...current, [name]: value }))
    }
    setStatus('')
    const errorField = name === 'otherFaculty' ? 'faculty' : name
    setFieldErrors((current) => ({ ...current, [errorField]: '' }))
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    if (!profileForm || isSaving) {
      return
    }

    const validation = validateProfileFields(profileForm)
    setFieldErrors(validation.errors)
    setStatus('')
    if (!validation.isValid) {
      setStatus('Please correct the highlighted fields.')
      return
    }

    setIsSaving(true)
    try {
      await updateProfile(validation.values)
      setStatus('Your profile changes have been saved.')
      setIsEditing(false)
    } catch (error) {
      if (error.code === 'DUPLICATE_STUDENT_ID') {
        setFieldErrors((current) => ({
          ...current,
          studentId: error.message,
        }))
      }
      setStatus(error.message || 'Unable to save your profile changes.')
    } finally {
      setIsSaving(false)
    }
  }

  const cancelProfileEdit = () => {
    setProfileForm(profile ? getEditableProfileValues(profile) : null)
    setFacultySelection(getFacultySelection(profile?.faculty))
    setFieldErrors({})
    setStatus('')
    setIsEditing(false)
  }

  const handleDelete = () => {
    setDeleteValues({ password: '', reason: '' })
    setDeleteStatus(
      'Account deletion is not connected. No account was deleted, and the password was not stored.',
    )
  }

  const isProfileUnavailable = !profileLoading && !profile

  return (
    <main className="dashboard-main settings-main">
      <div className="settings-content">
        <header className="settings-page-heading">
          <span className="settings-heading-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 20a7 7 0 0 1 14 0" />
            </svg>
          </span>
          <span>
            <h1>Profile</h1>
            <p>Manage your personal and academic details for your campus account.</p>
          </span>
        </header>

        {profileLoading && !profile && (
          <p className="settings-form-status" role="status">
            Loading your account profile...
          </p>
        )}

        {isProfileUnavailable && (
          <section className="settings-information" aria-label="Profile unavailable">
            <p className="settings-form-status" role="alert">
              {profileError ||
                'Your account profile could not be loaded. Please try again.'}
            </p>
            <button
              className="settings-save-button"
              type="button"
              onClick={() => void refreshProfile()}
              disabled={profileLoading}
            >
              {profileLoading ? 'Loading...' : 'Retry profile load'}
            </button>
          </section>
        )}

        {profile && (
          <>
            {profileError && (
              <section className="settings-information" aria-label="Profile refresh issue">
                <p className="settings-form-status" role="alert">
                  Profile refresh failed. Your saved changes may take a moment to appear elsewhere.
                </p>
                <button
                  className="settings-save-button"
                  type="button"
                  onClick={() => void refreshProfile()}
                  disabled={profileLoading}
                >
                  {profileLoading ? 'Loading...' : 'Retry profile load'}
                </button>
              </section>
            )}

            <section className="settings-profile-card" aria-label="Account profile">
              <div className="settings-profile-identity">
                <span className="settings-profile-avatar" aria-hidden="true">
                  {accountPresentation.initials}
                </span>
                <div className="settings-profile-details">
                  <h2>{profileName}</h2>
                  <div className="settings-profile-meta">
                    <span className="settings-role-badge">
                      {profile.role?.toUpperCase() || 'ACCOUNT'}
                    </span>
                    <span className="settings-student-id">
                      {profile.studentId || 'No Campus/Student ID'}
                    </span>
                  </div>
                </div>
              </div>
              {!isEditing && (
                <button
                  className="settings-edit-button"
                  type="button"
                  onClick={() => {
                    setStatus('')
                    setFieldErrors({})
                    setIsEditing(true)
                  }}
                  disabled={!profileForm || profileLoading}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m14 5 5 5M4 20l4.3-.9L19 8.4a2.1 2.1 0 0 0-3-3L5.3 16.1 4 20Z" />
                  </svg>
                  Edit profile
                </button>
              )}
            </section>

            {status && (
              <p
                className={`settings-form-status${status.includes('saved') ? ' is-success' : ' is-error'}`}
                role={status.includes('saved') ? 'status' : 'alert'}
                aria-live="polite"
              >
                {status}
              </p>
            )}

            <form
              id="settings-profile-form"
              className="settings-profile-form"
              onSubmit={saveProfile}
            >
              <fieldset
                className="settings-fieldset"
                aria-labelledby="settings-personal-title"
                disabled={!isEditing || !profileForm || isSaving || profileLoading}
              >
                <h2 className="settings-fieldset-title" id="settings-personal-title">
                  Personal information
                </h2>
                <div className="settings-field-grid">
                  <div className="settings-field">
                    <label htmlFor="settings-full-name">
                      Full name <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id="settings-full-name"
                      name="fullName"
                      type="text"
                      maxLength={PROFILE_FIELD_LIMITS.fullName}
                      pattern=".*\S.*"
                      autoComplete="name"
                      required
                      value={profileForm?.fullName ?? ''}
                      onChange={updateField}
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={
                        fieldErrors.fullName ? 'settings-full-name-error' : undefined
                      }
                    />
                    {fieldErrors.fullName && (
                      <small id="settings-full-name-error" role="alert">
                        {fieldErrors.fullName}
                      </small>
                    )}
                  </div>
                  <div className="settings-field">
                    <label htmlFor="settings-email">Email</label>
                    <input
                      id="settings-email"
                      type="email"
                      autoComplete="email"
                      value={user?.email || ''}
                      readOnly
                    />
                    <small>Email is managed by your sign-in provider.</small>
                  </div>
                </div>
              </fieldset>

              <fieldset
                className="settings-fieldset settings-academic-fieldset"
                aria-labelledby="settings-academic-title"
                disabled={!isEditing || !profileForm || isSaving || profileLoading}
              >
                <h2 className="settings-fieldset-title" id="settings-academic-title">
                  Academic information
                </h2>
                <div className="settings-field-grid">
                  <div className="settings-field">
                    <label htmlFor="settings-faculty">
                      Faculty <span aria-hidden="true">*</span>
                    </label>
                    <select
                      id="settings-faculty"
                      name="faculty"
                      required
                      value={facultySelection}
                      onChange={updateField}
                      aria-invalid={Boolean(fieldErrors.faculty)}
                      aria-describedby={
                        fieldErrors.faculty ? 'settings-faculty-error' : undefined
                      }
                    >
                      <option value="" disabled>
                        Select your faculty
                      </option>
                      {UNIVERSITY_FACULTIES.map(([value, label]) => (
                        <option value={value} key={value}>
                          {label}
                        </option>
                      ))}
                      <option value="other">Other</option>
                    </select>
                    {fieldErrors.faculty && (
                      <small id="settings-faculty-error" role="alert">
                        {fieldErrors.faculty}
                      </small>
                    )}
                  </div>
                  {facultySelection === 'other' && (
                    <div className="settings-field">
                      <label htmlFor="settings-other-faculty">
                        Department / faculty name <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="settings-other-faculty"
                        name="otherFaculty"
                        type="text"
                        maxLength={PROFILE_FIELD_LIMITS.faculty}
                        value={
                          facultySelection === 'other'
                            ? profileForm?.faculty ?? ''
                            : ''
                        }
                        onChange={updateField}
                        aria-invalid={Boolean(fieldErrors.faculty)}
                        aria-describedby={
                          fieldErrors.faculty ? 'settings-faculty-error' : undefined
                        }
                        required
                      />
                    </div>
                  )}
                  <div className="settings-field">
                    <label htmlFor="settings-student-id">
                      Campus / student ID <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id="settings-student-id"
                      name="studentId"
                      type="text"
                      maxLength={PROFILE_FIELD_LIMITS.studentId}
                      autoComplete="off"
                      required
                      value={profileForm?.studentId ?? ''}
                      onChange={updateField}
                      aria-invalid={Boolean(fieldErrors.studentId)}
                      aria-describedby={
                        fieldErrors.studentId ? 'settings-student-id-error' : undefined
                      }
                    />
                    {fieldErrors.studentId && (
                      <small id="settings-student-id-error" role="alert">
                        {fieldErrors.studentId}
                      </small>
                    )}
                    <small>Campus/Student IDs must be unique.</small>
                  </div>
                </div>
              </fieldset>

              <fieldset
                className="settings-fieldset settings-contact-fieldset"
                aria-labelledby="settings-contact-title"
                disabled={!isEditing || !profileForm || isSaving || profileLoading}
              >
                <h2 className="settings-fieldset-title" id="settings-contact-title">
                  Contact information
                </h2>
                <div className="settings-field settings-phone-field">
                  <label htmlFor="settings-phone">Phone number (optional)</label>
                  <input
                    id="settings-phone"
                    name="phone"
                    type="tel"
                    maxLength={PROFILE_FIELD_LIMITS.phone}
                    autoComplete="tel"
                    value={profileForm?.phone ?? ''}
                    onChange={updateField}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={
                      fieldErrors.phone ? 'settings-phone-error' : undefined
                    }
                  />
                  {fieldErrors.phone && (
                    <small id="settings-phone-error" role="alert">
                      {fieldErrors.phone}
                    </small>
                  )}
                  <small className="settings-phone-preview" hidden={!phonePreview}>
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path d="m8 12 2.5 2.5L16 9" />
                    </svg>
                    <span>{phonePreview}</span>
                  </small>
                </div>
              </fieldset>

              <section
                className="settings-information settings-account-info"
                aria-label="Account information"
              >
                <h2>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 11v5M12 8h.01" />
                  </svg>
                  ACCOUNT DETAILS
                </h2>
                <p>
                  Your profile changes are saved to your own campus account. Email and
                  administrator permissions cannot be changed here.
                </p>
              </section>
            </form>

            {isEditing && (
              <div className="settings-save-row">
                <button
                  className="settings-cancel-button"
                  type="button"
                  onClick={cancelProfileEdit}
                  disabled={isSaving || profileLoading}
                >
                  Cancel
                </button>
                <button
                  className="settings-save-button"
                  type="submit"
                  form="settings-profile-form"
                  disabled={isSaving || profileLoading}
                  aria-busy={isSaving}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 3h12l4 4v14H3V3h2Z" />
                    <path d="M7 3v6h10V3M7 21v-7h10v7" />
                  </svg>
                  {isSaving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            )}

            <section
              className="settings-danger-zone"
              aria-labelledby="settings-danger-title"
            >
              <h2 id="settings-danger-title">DANGER ZONE</h2>
              <p>
                Account deletion is unavailable in this frontend. Clicking the button
                will not delete your account or disable access.
              </p>
              <div id="settings-delete-form">
                <label
                  className="settings-visually-hidden"
                  htmlFor="settings-delete-password"
                >
                  Password confirmation
                </label>
                <input
                  id="settings-delete-password"
                  name="password"
                  type="password"
                  placeholder="Enter password to confirm"
                  autoComplete="off"
                  value={deleteValues.password}
                  onChange={(event) =>
                    setDeleteValues((current) => ({
                      ...current,
                      password: event.target.value,
                    }))
                  }
                />
                <label
                  className="settings-visually-hidden"
                  htmlFor="settings-delete-reason"
                >
                  Reason for account deletion (optional)
                </label>
                <input
                  id="settings-delete-reason"
                  name="reason"
                  type="text"
                  placeholder="Reason (optional)"
                  maxLength="300"
                  value={deleteValues.reason}
                  onChange={(event) =>
                    setDeleteValues((current) => ({
                      ...current,
                      reason: event.target.value,
                    }))
                  }
                />
                <p
                  className="settings-delete-status"
                  role="status"
                  aria-live="polite"
                  hidden={!deleteStatus}
                >
                  {deleteStatus}
                </p>
                <button
                  className="settings-delete-button"
                  type="button"
                  onClick={handleDelete}
                >
                  Delete My Account
                </button>
              </div>
              <small>Your password is never sent or stored by this frontend.</small>
            </section>

          </>
        )}
      </div>
    </main>
  )
}

export default SettingsPage
