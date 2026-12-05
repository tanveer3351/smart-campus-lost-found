import { Link } from 'react-router-dom'
import AuthLayout from '../../components/layout/AuthLayout.jsx'
import ResendVerificationButton from '../../components/forms/ResendVerificationButton.jsx'
import useAuth from '../../hooks/useAuth.js'

function EmailConfirmationPage() {
  const { authenticated, status, user } = useAuth()

  let message
  if (status === 'loading') {
    message = 'Checking the confirmation link...'
  } else if (user?.emailVerified === true) {
    message = 'Your email address is confirmed. You can continue to your account.'
  } else if (authenticated && user?.emailVerified === false) {
    message = 'Your email address still needs confirmation. Check your inbox or request another email.'
  } else {
    message = 'We could not confirm your email status. Follow the verification link again or sign in to check.'
  }

  return (
    <AuthLayout
      title="Email Verification | Smart Campus Lost & Found"
      heading="Email Verification"
      subtitle="Email confirmation keeps your account secure."
      switchPrompt="Ready to continue?"
      switchLabel="Sign In"
      switchTo="/login"
    >
      <p
        className={`auth-form-status ${
          user?.emailVerified === true ? 'auth-form-success' : ''
        }`}
        role="status"
        aria-live="polite"
      >
        {message}
      </p>
      {authenticated && user?.emailVerified === true ? (
        <Link to="/user-dashboard">Continue to your account</Link>
      ) : authenticated && user?.emailVerified === false && user.email ? (
        <ResendVerificationButton email={user.email} />
      ) : (
        <Link to="/login">Return to sign in</Link>
      )}
    </AuthLayout>
  )
}

export default EmailConfirmationPage
