import { useEffect, useLayoutEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import '../../styles/auth-pages.css'

function AuthLayout({
  title,
  heading,
  subtitle,
  formClassName = '',
  switchPrompt,
  switchLabel,
  switchTo,
  children,
}) {
  const location = useLocation()

  useLayoutEffect(() => {
    const bodyHadAuthClass = document.body.classList.contains('auth-body')
    document.body.classList.add('auth-body')
    return () => {
      if (!bodyHadAuthClass) {
        document.body.classList.remove('auth-body')
      }
    }
  }, [])

  useEffect(() => {
    const previousTitle = document.title
    document.title = title
    return () => {
      document.title = previousTitle
    }
  }, [title])

  const formClasses = ['Login-page', formClassName].filter(Boolean).join(' ')

  return (
    <main className="main-wrapper">
      <div className="logo-box">
        <i
          className="fa-solid fa-graduation-cap"
          style={{ color: '#FFB703', fontSize: '28px' }}
          aria-hidden="true"
        />
      </div>

      <h2>{heading}</h2>
      <p className="subtitle">{subtitle}</p>

      <div className={formClasses}>
        {children}
        <p className="bottom-text">
          {switchPrompt}{' '}
          <Link
            to={switchTo}
            state={location.state?.from ? { from: location.state.from } : undefined}
          >
            {switchLabel}
          </Link>
        </p>
      </div>

      <div className="back-home">
        <Link to="/">← Back to Home</Link>
      </div>
    </main>
  )
}

export default AuthLayout
