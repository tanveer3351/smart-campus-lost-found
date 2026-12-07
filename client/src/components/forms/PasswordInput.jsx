import { useState } from 'react'

function PasswordInput({
  id,
  name,
  placeholder,
  required = false,
  minLength,
  autoComplete,
  ariaInvalid = false,
  ariaDescribedBy,
}) {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div className="input-group input-group-password">
      <i className="fa-solid fa-lock icon" aria-hidden="true" />
      <input
        id={id}
        name={name}
        type={isVisible ? 'text' : 'password'}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
      />
      <button
        className="password-toggle eye-icon"
        type="button"
        aria-label={isVisible ? 'Hide password' : 'Show password'}
        aria-pressed={isVisible}
        onClick={() => setIsVisible((visible) => !visible)}
      >
        <i className={`fa-regular ${isVisible ? 'fa-eye-slash' : 'fa-eye'}`} aria-hidden="true" />
      </button>
    </div>
  )
}

export default PasswordInput
