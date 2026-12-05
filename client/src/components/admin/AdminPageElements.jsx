function AdminPageHeading({ title, description, badge }) {
  return (
    <header className="admin-page-heading">
      <div>
        <p className="admin-eyebrow">ADMIN CONTROL CENTER</p>
        <h1>{title}</h1>
        <p className="admin-page-description">{description}</p>
      </div>
      <span className="admin-mode-badge">
        <span aria-hidden="true" />
        {badge}
      </span>
    </header>
  )
}

function AdminPrototypeNotice({ label, children }) {
  return (
    <div className="admin-prototype-notice" role="note">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </svg>
      <p>
        <strong>{label}:</strong> {children}
      </p>
    </div>
  )
}

export { AdminPageHeading, AdminPrototypeNotice }
