import { useState } from 'react'
import AuthLayout from '../../components/layout/AuthLayout.jsx'
import PasswordInput from '../../components/forms/PasswordInput.jsx'
import useAuth from '../../hooks/useAuth.js'

function RegisterPage() {
  const [notice, setNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { register } = useAuth()

  const handleSubmit = async (event) => {
    event.preventDefault()
    setNotice('')
    setIsSubmitting(true)

    const formData = new FormData(event.currentTarget)
    try {
      const result = await register({
        fullName: formData.get('name'),
        studentId: formData.get('student_id'),
        email: formData.get('email'),
        faculty: formData.get('faculty'),
        phone: formData.get('phone'),
        password: formData.get('password'),
      })
      setNotice(
        result.requiresEmailConfirmation
          ? 'Account created. Check your email to confirm your address before signing in.'
          : 'Account created and signed in successfully.',
      )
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
      title="Create Account | Smart Campus Lost & Found"
      heading="Create Account"
      subtitle="Join the Smart University Lost & Found System"
      formClassName="register-page"
      switchPrompt="Already have an account?"
      switchLabel="Sign In"
      switchTo="/login"
    >
      <form onSubmit={handleSubmit} onChange={clearNotice}>
        <div className="form-group">
          <label htmlFor="register-name">FULL NAME <span className="required">*</span></label>
          <div className="input-group">
            <i className="fa-regular fa-user icon" aria-hidden="true" />
            <input id="register-name" name="name" type="text" placeholder="John Doe" autoComplete="name" required />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="register-student-id">STUDENT ID <span className="required">*</span></label>
            <div className="input-group">
              <i className="fa-solid fa-hashtag icon" aria-hidden="true" />
              <input id="register-student-id" name="student_id" type="text" placeholder="IT23844292" required />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="register-email">EMAIL <span className="required">*</span></label>
            <div className="input-group">
              <i className="fa-regular fa-envelope icon" aria-hidden="true" />
              <input id="register-email" name="email" type="email" placeholder="you@uni.edu" autoComplete="email" required />
            </div>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="register-faculty">FACULTY <span className="required">*</span></label>
          <div className="input-group">
            <i className="fa-solid fa-book-open icon" aria-hidden="true" />
            <select id="register-faculty" name="faculty" defaultValue="" required>
              <option value="" disabled hidden>Select your faculty</option>
              <option value="cs">Computer Science</option>
              <option value="ba">Business Administration</option>
              <option value="cse">Computer System Engineering</option>
              <option value="math">Mathematics</option>
              <option value="edu">Education</option>
              <option value="media">Media and Communication</option>
              <option value="ee">Electrical Engineering</option>
              <option value="pe">Physical Education</option>
            </select>
            <i className="fa-solid fa-chevron-down dropdown-arrow" aria-hidden="true" />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="register-phone">PHONE NUMBER (OPTIONAL)</label>
          <div className="input-group">
            <i className="fa-solid fa-phone icon" aria-hidden="true" />
            <input id="register-phone" name="phone" type="tel" placeholder="0712345678" autoComplete="tel" />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="register-password">PASSWORD <span className="required">*</span></label>
          <PasswordInput
            id="register-password"
            name="password"
            placeholder="Min 8 characters"
            required
          />
        </div>

        <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
          <i className="fa-solid fa-user-plus" aria-hidden="true" />
          {isSubmitting ? 'CREATING ACCOUNT...' : 'CREATE ACCOUNT'}
        </button>
        {notice && <p className="auth-form-status" role="status">{notice}</p>}
      </form>
    </AuthLayout>
  )
}

export default RegisterPage
