import { useState } from 'react'
import useAuth from '../../hooks/useAuth.js'
import useEmailCooldown from '../../hooks/useEmailCooldown.js'

function ResendVerificationButton({ email }) {
  const [feedback, setFeedback] = useState(null)
  const [isResending, setIsResending] = useState(false)
  const { resendVerificationEmail } = useAuth()
  const { isCoolingDown, secondsRemaining, startCooldown } = useEmailCooldown()

  const handleResend = async () => {
    if (isResending || isCoolingDown) {
      return
    }

    setFeedback(null)
    setIsResending(true)
    try {
      await resendVerificationEmail(email)
      setFeedback({
        message: 'If this address still needs verification, check your inbox shortly.',
        type: 'success',
      })
    } catch (error) {
      setFeedback({ message: error.message, type: 'error' })
    } finally {
      startCooldown()
      setIsResending(false)
    }
  }

  return (
    <div className="auth-resend-group">
      <button
        className="auth-resend-button"
        type="button"
        onClick={handleResend}
        disabled={isResending || isCoolingDown}
        aria-busy={isResending}
      >
        {isResending
          ? 'SENDING...'
          : isCoolingDown
            ? `RESEND IN ${secondsRemaining}s`
            : 'RESEND VERIFICATION EMAIL'}
      </button>
      {feedback && (
        <p
          className={`auth-form-status ${
            feedback.type === 'error' ? 'auth-form-error' : 'auth-form-success'
          }`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live={feedback.type === 'error' ? 'assertive' : 'polite'}
        >
          {feedback.message}
        </p>
      )}
    </div>
  )
}

export default ResendVerificationButton
