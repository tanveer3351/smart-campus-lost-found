import { useEffect, useState } from 'react'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import useAuth from '../../hooks/useAuth.js'
import { getDashboardProfilePresentation } from '../../utils/dashboardProfile.js'
import {
  getEditableProfileValues,
  PROFILE_FIELD_LIMITS,
  validateProfileFields,
} from '../../utils/profileValidation.js'

const FACULTIES = [
  ['cs', 'Computer Science'],
  ['ba', 'Business Administration'],
  ['cse', 'Computer System Engineering'],
  ['math', 'Mathematics'],
  ['edu', 'Education'],
  ['media', 'Media and Communication'],
  ['ee', 'Electrical Engineering'],
  ['pe', 'Physical Education'],
]

function SettingsPage() {
  useDashboardPageMetadata('Profile Settings | Smart Campus Lost & Found', ['settings-page'])

  const {
    user,
    profile,
    profileLoading,
    error: profileError,
    refreshProfile,
    updateProfile,
  } = useAuth()
  const [profileForm, setProfileForm] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [status, setStatus] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [deleteValues, setDeleteValues] = useState({ password: '', reason: '' })
  const [deleteStatus, setDeleteStatus] = useState('')
  const accountPresentation = getDashboardProfilePresentation({ user, profile })
  const profileName = profile?.fullName?.trim() || 'Name not set'
  const phonePreview =
    typeof profile?.phone === 'string' ? profile.phone.trim() : ''
  const hasFacultyOption = FACULTIES.some(([value]) => value === profileForm?.faculty)

  useEffect(() => {
    setProfileForm(profile ? getEditableProfileValues(profile) : null)
  }, [profile])

  const updateField = (event) => {
    const { name, value } = event.target
    setStatus('')
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setProfileForm((current) => ({ ...current, [name]: value }))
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
              <circle cx="12" cy="12" r="3" />
              <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z" />
            </svg>
          </span>
          <span>
            <h1>Profile Settings</h1>
            <p>Manage the information connected to your campus account.</p>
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
            </section>

            <form
              id="settings-profile-form"
              className="settings-profile-form"
              onSubmit={saveProfile}
            >
              <fieldset
                className="settings-fieldset"
                aria-labelledby="settings-personal-title"
                disabled={!profileForm || isSaving || profileLoading}
              >
                <h2 className="settings-fieldset-title" id="settings-personal-title">
                  PERSONAL INFORMATION
                </h2>
                <div className="settings-field-grid">
                  <div className="settings-field">
                    <label htmlFor="settings-full-name">
                      FULL NAME <span aria-hidden="true">*</span>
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
                    <label htmlFor="settings-email">EMAIL</label>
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
                disabled={!profileForm || isSaving || profileLoading}
              >
                <h2 className="settings-fieldset-title" id="settings-academic-title">
                  ACADEMIC INFORMATION
                </h2>
                <div className="settings-field-grid">
                  <div className="settings-field">
                    <label htmlFor="settings-faculty">
                      FACULTY <span aria-hidden="true">*</span>
                    </label>
                    <select
                      id="settings-faculty"
                      name="faculty"
                      required
                      value={profileForm?.faculty ?? ''}
                      onChange={updateField}
                      aria-invalid={Boolean(fieldErrors.faculty)}
                      aria-describedby={
                        fieldErrors.faculty ? 'settings-faculty-error' : undefined
                      }
                    >
                      <option value="" disabled>
                        Select your faculty
                      </option>
                      {!hasFacultyOption && profileForm?.faculty && (
                        <option value={profileForm.faculty}>
                          {profileForm.faculty}
                        </option>
                      )}
                      {FACULTIES.map(([value, label]) => (
                        <option value={value} key={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.faculty && (
                      <small id="settings-faculty-error" role="alert">
                        {fieldErrors.faculty}
                      </small>
                    )}
                  </div>
                  <div className="settings-field">
                    <label htmlFor="settings-student-id">
                      CAMPUS / STUDENT ID <span aria-hidden="true">*</span>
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
                disabled={!profileForm || isSaving || profileLoading}
              >
                <h2 className="settings-fieldset-title" id="settings-contact-title">
                  CONTACT INFORMATION
                </h2>
                <div className="settings-field settings-phone-field">
                  <label htmlFor="settings-phone">PHONE NUMBER (OPTIONAL)</label>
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

              <section className="settings-information" aria-label="Account information">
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
                  INFORMATION
                </h2>
                <p>
                  Your profile changes are saved to your own campus account. Email and
                  administrator permissions cannot be changed here.
                </p>
              </section>
            </form>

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

            <div className="settings-save-row">
              <p
                className="settings-form-status"
                role={status.includes('saved') ? 'status' : 'alert'}
                aria-live="polite"
                hidden={!status}
              >
                {status}
              </p>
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
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}

export default SettingsPage
