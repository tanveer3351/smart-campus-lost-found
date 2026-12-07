import { useState } from 'react'
import AuthLayout from '../../components/layout/AuthLayout.jsx'
import useEmailCooldown from '../../hooks/useEmailCooldown.js'
import useAuth from '../../hooks/useAuth.js'
import { isValidAuthEmail } from '../../utils/authValidation.js'

function ForgotPasswordPage() {
  const [notice, setNotice] = useState('')
  const [noticeType, setNoticeType] = useState('info')
  const [emailError, setEmailError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { requestPasswordReset } = useAuth()
  const {
    isCoolingDown,
    secondsRemaining,
    startCooldown,
  } = useEmailCooldown()

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting || isCoolingDown) {
      return
    }

    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim()
    setNotice('')
    setEmailError('')
    if (!isValidAuthEmail(email)) {
      setEmailError(email ? 'Enter a valid email address.' : 'Enter your email address.')
      return
    }

    setIsSubmitting(true)
    try {
      await requestPasswordReset(email)
      setNotice(
        'If an account exists for this email, password reset instructions will be sent.',
      )
      setNoticeType('success')
    } catch (error) {
      setNotice(error.message)
      setNoticeType('error')
    } finally {
      startCooldown()
      setIsSubmitting(false)
    }
  }

  const handleChange = () => {
    setNotice('')
    setEmailError('')
  }

  return (
    <AuthLayout
      title="Forgot Password | Smart Campus Lost & Found"
      heading="Reset Your Password"
      subtitle="Enter your account email and we will send password reset instructions."
      switchPrompt="Remembered your password?"
      switchLabel="Sign In"
      switchTo="/login"
    >
      <form noValidate onSubmit={handleSubmit} onChange={handleChange}>
        <div className="auth-field-group">
          <div className="input-group">
            <i className="fa-regular fa-envelope icon" aria-hidden="true" />
            <input
              id="forgot-password-email"
              type="email"
              name="email"
              placeholder="you@example.com"
              aria-label="Email"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'forgot-password-email-error' : undefined}
              autoComplete="email"
              required
            />
          </div>
          {emailError && (
            <p
              className="auth-field-error"
              id="forgot-password-email-error"
              role="alert"
            >
              {emailError}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={isSubmitting || isCoolingDown}
          aria-busy={isSubmitting}
        >
          {isSubmitting
            ? 'SENDING...'
            : isCoolingDown
              ? `TRY AGAIN IN ${secondsRemaining}s`
              : 'SEND RESET INSTRUCTIONS'}
        </button>
        {notice && (
          <p
            className={`auth-form-status ${
              noticeType === 'error' ? 'auth-form-error' : 'auth-form-success'
            }`}
            role={noticeType === 'error' ? 'alert' : 'status'}
            aria-live={noticeType === 'error' ? 'assertive' : 'polite'}
          >
            {notice}
          </p>
        )}
      </form>
    </AuthLayout>
  )
}

export default ForgotPasswordPage
