import { useState } from 'react'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const STORAGE_KEY = 'smartCampusProfile:IT65858595'
const defaultProfile = {
  name: 'Tanveer',
  email: 'tanveereditings@gmail.com',
  phone: '3063351221',
}

function readProfile() {
  let savedProfile
  try {
    savedProfile = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return {
      profile: defaultProfile,
      status: 'Browser storage is unavailable. Profile changes cannot be saved on this device.',
      disableSave: true,
    }
  }

  if (!savedProfile) return { profile: defaultProfile, status: '', disableSave: false }

  try {
    const profile = JSON.parse(savedProfile)
    if (
      !profile ||
      typeof profile.name !== 'string' ||
      typeof profile.email !== 'string' ||
      typeof profile.phone !== 'string'
    ) {
      throw new TypeError('Saved profile details have an invalid format.')
    }
    return { profile, status: '', disableSave: false }
  } catch {
    return {
      profile: defaultProfile,
      status:
        'Saved profile details could not be read. Changes cannot be saved until the browser data is repaired.',
      disableSave: true,
    }
  }
}

function SettingsPage() {
  useDashboardPageMetadata('Profile Settings | Smart Campus Lost & Found', ['settings-page'])

  const [savedData] = useState(readProfile)
  const [profile, setProfile] = useState(savedData.profile)
  const [status, setStatus] = useState(savedData.status)
  const [deleteValues, setDeleteValues] = useState({ password: '', reason: '' })
  const [deleteStatus, setDeleteStatus] = useState('')
  const profileName = profile.name.trim() || 'Tanveer'
  const avatarLetter = (profile.name.trim() || 'T').charAt(0).toUpperCase()
  const phonePreview = profile.phone.trim()

  const updateProfile = (event) => {
    setProfile((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const saveProfile = (event) => {
    event.preventDefault()
    setStatus('')

    const profileToSave = {
      name: profile.name.trim(),
      email: profile.email.trim(),
      phone: profile.phone.trim(),
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profileToSave))
    } catch {
      setStatus('Profile changes could not be saved in this browser.')
      return
    }

    setProfile(profileToSave)
    setStatus('Changes saved in this browser only. Your campus account was not updated.')
  }

  const handleDelete = () => {
    setDeleteValues({ password: '', reason: '' })
    setDeleteStatus(
      'Account deletion is not connected. No account was deleted, and the password was not stored.',
    )
  }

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
            <p>Manage your account details</p>
          </span>
        </header>

        <section className="settings-profile-card" aria-label="Account profile">
          <span className="settings-profile-avatar" aria-hidden="true">
            {avatarLetter}
          </span>
          <div className="settings-profile-details">
            <h2>{profileName}</h2>
            <div className="settings-profile-meta">
              <span className="settings-role-badge">STUDENT</span>
              <span className="settings-student-id">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                IT65858595
              </span>
            </div>
          </div>
        </section>

        <form
          id="settings-profile-form"
          className="settings-profile-form"
          onSubmit={saveProfile}
        >
          <fieldset className="settings-fieldset" aria-labelledby="settings-personal-title">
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
                  name="name"
                  type="text"
                  maxLength="80"
                  pattern=".*\S.*"
                  required
                  value={profile.name}
                  onChange={updateProfile}
                />
              </div>
              <div className="settings-field">
                <label htmlFor="settings-email">
                  EMAIL <span aria-hidden="true">*</span>
                </label>
                <input
                  id="settings-email"
                  name="email"
                  type="email"
                  maxLength="120"
                  required
                  value={profile.email}
                  onChange={updateProfile}
                />
              </div>
            </div>
          </fieldset>

          <fieldset
            className="settings-fieldset settings-academic-fieldset"
            aria-labelledby="settings-academic-title"
          >
            <h2 className="settings-fieldset-title" id="settings-academic-title">
              ACADEMIC INFORMATION
            </h2>
            <div className="settings-field-grid">
              <div className="settings-field">
                <label htmlFor="settings-faculty">FACULTY</label>
                <div className="settings-readonly-field">
                  <input id="settings-faculty" type="text" value="COMPUTING" readOnly />
                  <span>READ-ONLY</span>
                </div>
                <small>
                  Your faculty cannot be changed after registration. Contact admin if changes are
                  needed.
                </small>
              </div>
              <div className="settings-field">
                <label htmlFor="settings-student-id">STUDENT / STAFF ID</label>
                <input id="settings-student-id" type="text" value="IT65858595" readOnly />
                <small>
                  Your student ID cannot be changed. Contact admin if changes are needed.
                </small>
              </div>
            </div>
          </fieldset>

          <fieldset
            className="settings-fieldset settings-contact-fieldset"
            aria-labelledby="settings-contact-title"
          >
            <h2 className="settings-fieldset-title" id="settings-contact-title">
              CONTACT INFORMATION
            </h2>
            <div className="settings-field settings-phone-field">
              <label htmlFor="settings-phone">PHONE NUMBER</label>
              <input
                id="settings-phone"
                name="phone"
                type="tel"
                maxLength="25"
                autoComplete="tel"
                value={profile.phone}
                onChange={updateProfile}
              />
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

          <section className="settings-information" aria-label="Protected information">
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
              <strong>Protected Fields:</strong> Your faculty and student ID are protected and
              cannot be changed after registration. This ensures data integrity and security. If
              you need to update these fields, please contact the administration office.
            </p>
          </section>
        </form>

        <section className="settings-danger-zone" aria-labelledby="settings-danger-title">
          <h2 id="settings-danger-title">DANGER ZONE</h2>
          <p>
            Account deletion is unavailable in this frontend. Clicking the button will not delete
            your account or disable access.
          </p>
          <div id="settings-delete-form">
            <label className="settings-visually-hidden" htmlFor="settings-delete-password">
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
                setDeleteValues((current) => ({ ...current, password: event.target.value }))
              }
            />
            <label className="settings-visually-hidden" htmlFor="settings-delete-reason">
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
                setDeleteValues((current) => ({ ...current, reason: event.target.value }))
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
            <button className="settings-delete-button" type="button" onClick={handleDelete}>
              Delete My Account
            </button>
          </div>
          <small>Your password is never sent or stored by this frontend.</small>
        </section>

        <div className="settings-save-row">
          <p className="settings-form-status" role="status" aria-live="polite" hidden={!status}>
            {status}
          </p>
          <button
            className="settings-save-button"
            type="submit"
            form="settings-profile-form"
            disabled={savedData.disableSave}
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
            Save Changes
          </button>
        </div>
      </div>
    </main>
  )
}

export default SettingsPage
