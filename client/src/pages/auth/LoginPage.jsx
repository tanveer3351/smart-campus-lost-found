import { useState } from 'react'
import AuthLayout from '../../components/layout/AuthLayout.jsx'
import useAuth from '../../hooks/useAuth.js'

function LoginPage() {
  const [notice, setNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { login } = useAuth()

  const handleSubmit = async (event) => {
    event.preventDefault()
    setNotice('')
    setIsSubmitting(true)

    const formData = new FormData(event.currentTarget)
    try {
      await login({
        email: formData.get('email'),
        password: formData.get('password'),
      })
      setNotice('Signed in successfully.')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const clearNotice = () => {
    if (notice) {
      setNotice('')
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
      <form onSubmit={handleSubmit} onChange={clearNotice}>
        <div className="input-group">
          <i className="fa-regular fa-user icon" aria-hidden="true" />
          <input
            type="email"
            placeholder="Email"
            name="email"
            aria-label="Email"
            autoComplete="email"
            required
          />
        </div>

        <div className="input-group">
          <i className="fa-solid fa-lock icon" aria-hidden="true" />
          <input
            type="password"
            placeholder="Password"
            name="password"
            aria-label="Password"
            autoComplete="current-password"
            required
          />
        </div>

        <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
          <i className="fa-solid fa-arrow-right-to-bracket" aria-hidden="true" />
          {isSubmitting ? 'SIGNING IN...' : 'SIGN IN'}
        </button>
        {notice && <p className="auth-form-status" role="status">{notice}</p>}
      </form>
    </AuthLayout>
  )
}

export default LoginPage
