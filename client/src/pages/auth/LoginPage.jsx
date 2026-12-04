import { useState } from 'react'
import AuthLayout from '../../components/layout/AuthLayout.jsx'

function LoginPage() {
  const [notice, setNotice] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    setNotice("Sign-in isn't connected to an authentication service. No sign-in was attempted.")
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
            type="text"
            placeholder="Campus ID"
            name="campus_id"
            aria-label="Campus ID"
            autoComplete="username"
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

        <button type="submit">
          <i className="fa-solid fa-arrow-right-to-bracket" aria-hidden="true" />
          SIGN IN
        </button>
        {notice && <p className="auth-form-status" role="status">{notice}</p>}
      </form>
    </AuthLayout>
  )
}

export default LoginPage
