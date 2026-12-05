import { useState } from 'react'
import { Link } from 'react-router-dom'
import ResendVerificationButton from '../../components/forms/ResendVerificationButton.jsx'
import AuthLayout from '../../components/layout/AuthLayout.jsx'
import useAuth from '../../hooks/useAuth.js'
import {
  getLoginVerificationResendEmail,
  validateLoginCredentials,
} from '../../utils/authValidation.js'

function LoginPage() {
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [resendEmail, setResendEmail] = useState('')
  const { login } = useAuth()

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) {
      return
    }

    setNotice('')
    setResendEmail('')
    const formData = new FormData(event.currentTarget)
    const credentials = {
      email: String(formData.get('email') ?? '').trim(),
      password: String(formData.get('password') ?? ''),
    }
    const errors = validateLoginCredentials(credentials)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      await login(credentials)
    } catch (error) {
      setNotice(error.message)
      setResendEmail(getLoginVerificationResendEmail(error, credentials.email))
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
        return next
      })
    }
    if (notice) {
      setNotice('')
    }
    if (event.target.name === 'email' && resendEmail) {
      setResendEmail('')
    }
  }

  return (
    <AuthLayout
      title="Login | Smart Campus Lost & Found"
      heading="Welcome Back"
      subtitle="Sign in to the Smart University Lost & Found System"
      switchPrompt="Don't have an account?"
      switchLabel="Register here"
      switchTo="/register"
    >
      <form noValidate onSubmit={handleSubmit} onChange={handleChange}>
        <div className="auth-field-group">
          <div className="input-group">
            <i className="fa-regular fa-user icon" aria-hidden="true" />
            <input
              id="login-email"
              type="email"
              placeholder="Email"
              name="email"
              aria-label="Email"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              autoComplete="email"
              required
            />
          </div>
          {fieldErrors.email && (
            <p className="auth-field-error" id="login-email-error" role="alert">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="auth-field-group">
          <div className="input-group">
            <i className="fa-solid fa-lock icon" aria-hidden="true" />
            <input
              id="login-password"
              type="password"
              placeholder="Password"
              name="password"
              aria-label="Password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              autoComplete="current-password"
              required
            />
          </div>
          {fieldErrors.password && (
            <p className="auth-field-error" id="login-password-error" role="alert">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <p className="bottom-text">
          <Link to="/forgot-password">Forgot Password?</Link>
        </p>

        <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
          <i className="fa-solid fa-arrow-right-to-bracket" aria-hidden="true" />
          {isSubmitting ? 'SIGNING IN...' : 'SIGN IN'}
        </button>
        {notice && (
          <p className="auth-form-status auth-form-error" role="alert" aria-live="assertive">
            {notice}
          </p>
        )}
        {resendEmail && <ResendVerificationButton email={resendEmail} />}
      </form>
    </AuthLayout>
  )
}

export default LoginPage
