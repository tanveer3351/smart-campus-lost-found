import { useState } from 'react'
import AuthLayout from '../../components/layout/AuthLayout.jsx'
import PasswordInput from '../../components/forms/PasswordInput.jsx'
import ResendVerificationButton from '../../components/forms/ResendVerificationButton.jsx'
import useAuth from '../../hooks/useAuth.js'
import { UNIVERSITY_FACULTIES } from '../../data/universityFaculties.js'
import {
  MIN_PASSWORD_LENGTH,
  validateRegistrationDetails,
} from '../../utils/authValidation.js'

function RegisterPage() {
  const [facultySelection, setFacultySelection] = useState('')
  const [notice, setNotice] = useState('')
  const [noticeType, setNoticeType] = useState('info')
  const [fieldErrors, setFieldErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [resendEmail, setResendEmail] = useState('')
  const { register } = useAuth()

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) {
      return
    }

    setNotice('')
    setResendEmail('')

    const formData = new FormData(event.currentTarget)
    const selectedFaculty = String(formData.get('faculty') ?? '').trim()
    const otherFaculty = String(formData.get('other_faculty') ?? '').trim()
    const details = {
      fullName: String(formData.get('name') ?? '').trim(),
      studentId: String(formData.get('student_id') ?? '').trim(),
      email: String(formData.get('email') ?? '').trim(),
      faculty: selectedFaculty === 'other' ? otherFaculty : selectedFaculty,
      phone: String(formData.get('phone') ?? '').trim(),
      password: String(formData.get('password') ?? ''),
    }
    const errors = validateRegistrationDetails(details)
    if (selectedFaculty === 'other' && !otherFaculty) {
      errors.faculty = 'Enter your department or faculty.'
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      const result = await register(details)
      if (result.requiresEmailConfirmation) {
        setNotice(
          'If registration was accepted, check your inbox for a verification link before signing in.',
        )
        setNoticeType('info')
        if (
          result.canResendVerification &&
          result.user?.email?.toLowerCase() === details.email.toLowerCase()
        ) {
          setResendEmail(result.user.email)
        }
      } else {
        setNotice('Account created and signed in.')
        setNoticeType('success')
      }
    } catch (error) {
      setNotice(error.message)
      setNoticeType('error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (event) => {
    const field = event.target.name
    const errorField = field === 'other_faculty' ? 'faculty' : field
    if (errorField && fieldErrors[errorField]) {
      setFieldErrors((current) => {
        const next = { ...current }
        delete next[errorField]
        return next
      })
    }
    if (notice) {
      setNotice('')
    }
    if (resendEmail) {
      setResendEmail('')
    }
  }

  const renderFieldError = (name) =>
    fieldErrors[name] ? (
      <p className="auth-field-error" id={`register-${name}-error`} role="alert">
        {fieldErrors[name]}
      </p>
    ) : null

  return (
    <AuthLayout
      title="Create Account | Smart Campus Lost & Found"
      heading="Create Account"
      subtitle="Join SIBAU UNI Lost & Found"
      formClassName="register-page"
      switchPrompt="Already have an account?"
      switchLabel="Sign In"
      switchTo="/login"
    >
      <form noValidate onSubmit={handleSubmit} onChange={handleChange}>
        <div className="form-group">
          <label htmlFor="register-name">
            FULL NAME <span className="required">*</span>
          </label>
          <div className="input-group">
            <i className="fa-regular fa-user icon" aria-hidden="true" />
            <input
              id="register-name"
              name="name"
              type="text"
              placeholder="Your full name"
              autoComplete="name"
              maxLength={120}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'register-name-error' : undefined}
              required
            />
          </div>
          {renderFieldError('name')}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="register-student-id">
              STUDENT ID <span className="required">*</span>
            </label>
            <div className="input-group">
              <i className="fa-solid fa-hashtag icon" aria-hidden="true" />
              <input
                id="register-student-id"
                name="student_id"
                type="text"
                maxLength={40}
                aria-invalid={Boolean(fieldErrors.student_id)}
                aria-describedby={
                  fieldErrors.student_id ? 'register-student_id-error' : undefined
                }
                required
              />
            </div>
            {renderFieldError('student_id')}
          </div>

          <div className="form-group">
            <label htmlFor="register-email">
              EMAIL <span className="required">*</span>
            </label>
            <div className="input-group">
              <i className="fa-regular fa-envelope icon" aria-hidden="true" />
              <input
                id="register-email"
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
                required
              />
            </div>
            {renderFieldError('email')}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="register-faculty">
            FACULTY <span className="required">*</span>
          </label>
          <div className="input-group">
            <i className="fa-solid fa-book-open icon" aria-hidden="true" />
            <select
              id="register-faculty"
              name="faculty"
              value={facultySelection}
              onChange={(event) => setFacultySelection(event.target.value)}
              aria-invalid={Boolean(fieldErrors.faculty)}
              aria-describedby={
                fieldErrors.faculty ? 'register-faculty-error' : undefined
              }
              required
            >
              <option value="" disabled hidden>Select your faculty</option>
              {UNIVERSITY_FACULTIES.map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
              <option value="other">Other</option>
            </select>
            <i className="fa-solid fa-chevron-down dropdown-arrow" aria-hidden="true" />
          </div>
          {facultySelection !== 'other' && renderFieldError('faculty')}
        </div>

        {facultySelection === 'other' && (
          <div className="form-group">
            <label htmlFor="register-other-faculty">
              DEPARTMENT / FACULTY NAME <span className="required">*</span>
            </label>
            <div className="input-group">
              <i className="fa-solid fa-book-open icon" aria-hidden="true" />
              <input
                id="register-other-faculty"
                name="other_faculty"
                type="text"
                placeholder="Enter your department or faculty"
                maxLength={100}
                aria-invalid={Boolean(fieldErrors.faculty)}
                aria-describedby={
                  fieldErrors.faculty ? 'register-faculty-error' : undefined
                }
                required
              />
            </div>
            {renderFieldError('faculty')}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="register-phone">PHONE NUMBER (OPTIONAL)</label>
          <div className="input-group">
            <i className="fa-solid fa-phone icon" aria-hidden="true" />
            <input
              id="register-phone"
              name="phone"
              type="tel"
              placeholder="03012345678"
              autoComplete="tel"
              maxLength={40}
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? 'register-phone-error' : undefined}
            />
          </div>
          {renderFieldError('phone')}
        </div>

        <div className="form-group">
          <label htmlFor="register-password">
            PASSWORD <span className="required">*</span>
          </label>
          <PasswordInput
            id="register-password"
            name="password"
            placeholder="Min 8 characters"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
            ariaInvalid={Boolean(fieldErrors.password)}
            ariaDescribedBy={
              fieldErrors.password ? 'register-password-error' : undefined
            }
          />
          {renderFieldError('password')}
        </div>

        <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
          <i className="fa-solid fa-user-plus" aria-hidden="true" />
          {isSubmitting ? 'CREATING ACCOUNT...' : 'CREATE ACCOUNT'}
        </button>
        {notice && (
          <p
            className={`auth-form-status ${
              noticeType === 'error'
                ? 'auth-form-error'
                : noticeType === 'success'
                  ? 'auth-form-success'
                  : ''
            }`}
            role={noticeType === 'error' ? 'alert' : 'status'}
            aria-live={noticeType === 'error' ? 'assertive' : 'polite'}
          >
            {notice}
          </p>
        )}
        {resendEmail && <ResendVerificationButton email={resendEmail} />}
      </form>
    </AuthLayout>
  )
}

export default RegisterPage
