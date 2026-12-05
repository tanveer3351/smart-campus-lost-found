import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../../components/layout/AuthLayout.jsx'
import PasswordInput from '../../components/forms/PasswordInput.jsx'
import useAuth from '../../hooks/useAuth.js'
import { MIN_PASSWORD_LENGTH } from '../../utils/authValidation.js'

function ResetPasswordPage() {
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isComplete, setIsComplete] = useState(false)
  const [logoutWarning, setLogoutWarning] = useState('')
  const {
    authenticated,
    isPasswordRecovery,
    isPasswordRecoveryChecking,
    isPasswordRecoveryVerificationError,
    status,
    updatePassword,
  } = useAuth()

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting || !authenticated || !isPasswordRecovery) {
      return
    }

    const formData = new FormData(event.currentTarget)
    const password = String(formData.get('password') ?? '')
    const confirmation = String(formData.get('confirmPassword') ?? '')
    const errors = {}

    if (!password) {
      errors.password = 'Enter a new password.'
    } else if (password.length < MIN_PASSWORD_LENGTH) {
      errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
    }
    if (!confirmation) {
      errors.confirmPassword = 'Confirm your new password.'
    } else if (password !== confirmation) {
      errors.confirmPassword = 'The passwords do not match.'
    }

    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setNotice('')
    setIsSubmitting(true)
    try {
      const result = await updatePassword(password)
      setLogoutWarning(result?.logoutWarning ?? '')
      setIsComplete(true)
    } catch (error) {
      setNotice(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (event) => {
    const field = event.target.name
    if (field && fieldErrors[field]) {
      setFieldErrors((current) => {
        const next = { ...current }
        delete next[field]
        if (field === 'password' && next.confirmPassword) {
          delete next.confirmPassword
        }
        return next
      })
    }
    if (notice) {
      setNotice('')
    }
  }

  let content
  if (isComplete) {
    content = (
      <>
        <p className="auth-form-status" role="status">
          Your password has been updated. Sign in with your new password.
        </p>
        {logoutWarning && (
          <p className="auth-form-status auth-form-error" role="alert">
            {logoutWarning}
          </p>
        )}
        <Link to="/login">Continue to sign in</Link>
      </>
    )
  } else if (status === 'loading' || isPasswordRecoveryChecking) {
    content = (
      <p className="auth-form-status" role="status">
        Verifying your password reset link...
      </p>
    )
  } else if (isPasswordRecoveryVerificationError) {
    content = (
      <>
        <p className="auth-form-status auth-form-error" role="alert">
          We could not verify this password reset link. Request a new reset email.
        </p>
        <Link to="/forgot-password">Request a new reset email</Link>
      </>
    )
  } else if (!authenticated || !isPasswordRecovery) {
    content = (
      <>
        <p className="auth-form-status" role="alert">
          This password reset link is invalid or has expired. Request a new reset email.
        </p>
        <Link to="/forgot-password">Request a new reset email</Link>
      </>
    )
  } else {
    content = (
      <form noValidate onSubmit={handleSubmit} onChange={handleChange}>
        <div className="form-group">
          <label htmlFor="reset-password">NEW PASSWORD</label>
          <PasswordInput
            id="reset-password"
            name="password"
            placeholder="Min 8 characters"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
            ariaInvalid={Boolean(fieldErrors.password)}
            ariaDescribedBy={
              fieldErrors.password ? 'reset-password-error' : undefined
            }
          />
          {fieldErrors.password && (
            <p className="auth-field-error" id="reset-password-error" role="alert">
              {fieldErrors.password}
            </p>
          )}
        </div>
        <div className="form-group">
          <label htmlFor="confirm-reset-password">CONFIRM NEW PASSWORD</label>
          <PasswordInput
            id="confirm-reset-password"
            name="confirmPassword"
            placeholder="Confirm password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
            ariaInvalid={Boolean(fieldErrors.confirmPassword)}
            ariaDescribedBy={
              fieldErrors.confirmPassword ? 'confirm-reset-password-error' : undefined
            }
          />
          {fieldErrors.confirmPassword && (
            <p
              className="auth-field-error"
              id="confirm-reset-password-error"
              role="alert"
            >
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>
        <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
          {isSubmitting ? 'UPDATING...' : 'UPDATE PASSWORD'}
        </button>
        {notice && <p className="auth-form-status" role="alert">{notice}</p>}
      </form>
    )
  }

  return (
    <AuthLayout
      title="Choose a New Password | Smart Campus Lost & Found"
      heading={isComplete ? 'Password Updated' : 'Choose a New Password'}
      subtitle="Use a new password to secure your account."
      switchPrompt="Return to"
      switchLabel="Sign In"
      switchTo="/login"
    >
      {content}
    </AuthLayout>
  )
}

export default ResetPasswordPage
