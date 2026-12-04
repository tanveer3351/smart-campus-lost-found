import { useEffect, useRef, useState } from 'react'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const claimStatuses = [
  'All Claims',
  'Under Review',
  'AI Screening',
  'Admin Review',
  'Approved',
  'Rejected',
  'Completed',
]
const sortOptions = ['Newest First', 'Oldest First', 'By Status']

function ClaimsDropdown({
  id,
  label,
  options,
  selected,
  isOpen,
  onOpenChange,
  onSelect,
  dropdownRef,
  sort = false,
}) {
  return (
    <details
      className={`claims-dropdown${sort ? ' claims-sort-dropdown' : ''}`}
      ref={dropdownRef}
      open={isOpen}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
    >
      <summary
        className="claims-control"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={`${id}-menu`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {sort ? (
            <path d="M8 4v15m0 0-4-4m4 4 4-4M16 20V5m0 0-4 4m4-4 4 4" />
          ) : (
            <path d="M4 5h16l-6.5 7.5V19l-3 1v-7.5L4 5Z" />
          )}
        </svg>
        <span className="claims-control-label">{selected}</span>
        <svg
          className="claims-control-chevron"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m7 10 5 5 5-5" />
        </svg>
      </summary>
      <div
        className="claims-menu"
        id={`${id}-menu`}
        role="menu"
        aria-label={sort ? 'Claim sort order' : 'Claim status'}
      >
        {options.map((option) => (
          <button
            className={`claims-menu-option${selected === option ? ' is-selected' : ''}`}
            type="button"
            role="menuitemradio"
            aria-checked={selected === option}
            key={option}
            onClick={() => onSelect(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </details>
  )
}

function MyClaimsPage() {
  useDashboardPageMetadata('My Claims | Smart Campus Lost & Found', ['claims-page'])

  const [openDropdown, setOpenDropdown] = useState(null)
  const [selectedStatus, setSelectedStatus] = useState(claimStatuses[0])
  const [selectedSort, setSelectedSort] = useState(sortOptions[0])
  const statusRef = useRef(null)
  const sortRef = useRef(null)

  useEffect(() => {
    if (!openDropdown) return undefined

    const closeOnOutsideClick = (event) => {
      if (!statusRef.current?.contains(event.target) && !sortRef.current?.contains(event.target)) {
        setOpenDropdown(null)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return
      const currentDropdown = openDropdown === 'status' ? statusRef : sortRef
      setOpenDropdown(null)
      currentDropdown.current?.querySelector('.claims-control')?.focus()
    }

    document.addEventListener('click', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('click', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [openDropdown])

  const selectOption = (dropdown, option) => {
    if (dropdown === 'status') setSelectedStatus(option)
    else setSelectedSort(option)
    setOpenDropdown(null)
    const controlRef = dropdown === 'status' ? statusRef : sortRef
    controlRef.current?.querySelector('.claims-control')?.focus()
  }

  return (
    <main className="dashboard-main claims-main">
      <div className="claims-content">
        <header className="claims-header">
          <div className="claims-heading">
            <span className="claims-heading-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
            </span>
            <span>
              <h1>My Claims</h1>
              <p>0 claims total</p>
            </span>
          </div>
          <div className="claims-toolbar" aria-label="Claim filters">
            <ClaimsDropdown
              id="claims-status"
              label="Filter claims by status"
              options={claimStatuses}
              selected={selectedStatus}
              isOpen={openDropdown === 'status'}
              onOpenChange={(isOpen) => setOpenDropdown(isOpen ? 'status' : null)}
              onSelect={(option) => selectOption('status', option)}
              dropdownRef={statusRef}
            />
            <ClaimsDropdown
              id="claims-sort"
              label="Sort claims"
              options={sortOptions}
              selected={selectedSort}
              isOpen={openDropdown === 'sort'}
              onOpenChange={(isOpen) => setOpenDropdown(isOpen ? 'sort' : null)}
              onSelect={(option) => selectOption('sort', option)}
              dropdownRef={sortRef}
              sort
            />
          </div>
        </header>

        <section className="claims-empty-state" role="status" aria-label="No claims">
          <span className="claims-empty-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.5 4.5" />
            </svg>
          </span>
          <h2>No claims yet</h2>
          <p>When you submit a claim for a found item, it will appear here</p>
        </section>
      </div>
    </main>
  )
}

export default MyClaimsPage
