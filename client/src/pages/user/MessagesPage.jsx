import { useRef, useState } from 'react'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const STORAGE_KEY = 'smartCampusSupportRequests:IT65858595'

function readSavedRequests() {
  try {
    const storedRequests = window.localStorage.getItem(STORAGE_KEY)
    if (!storedRequests) return { requests: [], error: '' }

    const requests = JSON.parse(storedRequests)
    if (
      !Array.isArray(requests) ||
      !requests.every(
        (request) =>
          request &&
          typeof request.subject === 'string' &&
          typeof request.description === 'string' &&
          typeof request.id === 'string',
      )
    ) {
      throw new TypeError('Saved support requests have an invalid format.')
    }

    return { requests, error: '' }
  } catch {
    return {
      requests: [],
      error: 'Saved notes could not be read or browser storage is unavailable.',
    }
  }
}

function MessagesPage() {
  useDashboardPageMetadata('Support Notes | Smart Campus Lost & Found', ['messages-page'])

  const [initialRequests] = useState(readSavedRequests)
  const [requests, setRequests] = useState(initialRequests.requests)
  const [status, setStatus] = useState(initialRequests.error)
  const [formValues, setFormValues] = useState({ subject: '', description: '' })
  const subjectRef = useRef(null)
  const descriptionRef = useRef(null)

  const updateForm = (event) => {
    event.target.setCustomValidity('')
    setStatus(initialRequests.error)
    setFormValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const submitRequest = (event) => {
    event.preventDefault()
    setStatus('')

    const subject = formValues.subject.trim()
    const description = formValues.description.trim()
    if (!subject || !description) {
      const invalidInput = !subject ? subjectRef.current : descriptionRef.current
      invalidInput?.setCustomValidity('Enter a subject and details before saving this note.')
      invalidInput?.reportValidity()
      return
    }

    if (initialRequests.error) {
      setStatus('This browser cannot save the note, so it was not stored.')
      return
    }

    const request = {
      id: `SR-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`,
      subject,
      description,
      createdAt: new Date().toISOString(),
    }
    const updatedRequests = [request, ...requests]

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedRequests))
    } catch {
      setStatus('The note could not be saved in this browser.')
      return
    }

    setRequests(updatedRequests)
    setFormValues({ subject: '', description: '' })
    setStatus('Note saved on this device only. It has not been sent to staff.')
  }

  return (
    <main className="dashboard-main messages-main">
      <div className="messages-content">
        <header className="messages-page-heading">
          <span className="messages-heading-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.2 9.2 0 0 1-4-.9L3 20l1.1-4.3a8.1 8.1 0 0 1-1.1-4.2A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z" />
            </svg>
          </span>
          <span className="messages-heading-copy">
            <h1>Support notes</h1>
            <p>Save a personal note on this device. It will not reach the support team.</p>
          </span>
          <span className="messages-status-badge">
            <span aria-hidden="true" />
            Local only
          </span>
        </header>

        <div className="messages-layout">
          <aside className="messages-conversations" aria-label="Saved personal notes">
            <div className="messages-history-heading">
              <div>
                <span className="messages-section-label">Saved on this device</span>
                <h2>Note history</h2>
              </div>
              <span
                className="messages-history-count"
                aria-label={`${requests.length} saved notes`}
              >
                {requests.length}
              </span>
            </div>
            {requests.length === 0 ? (
              <div className="messages-history-empty" role="status">
                <span className="messages-history-empty-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
                    <path d="M14 4v4h4M9 13h6M9 16h6" />
                  </svg>
                </span>
                <h3>No saved notes yet</h3>
                <p>Notes you save will appear here.</p>
              </div>
            ) : (
              <div className="messages-request-list" aria-live="polite">
                {requests.map((request) => (
                  <article className="messages-request-item" key={request.id}>
                    <h3>{request.subject}</h3>
                    <p>Saved on this device · not sent to staff</p>
                  </article>
                ))}
              </div>
            )}
          </aside>

          <section className="messages-request-panel" aria-labelledby="messages-request-title">
            <div className="messages-form-heading">
              <span className="messages-form-heading-icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
              <div>
                <span className="messages-section-label">Personal note</span>
                <h2 id="messages-request-title">Save a personal note</h2>
              </div>
            </div>
            <p className="messages-request-intro">
              Keep details for your own reference. This form does not contact the support team.
            </p>
            <div className="messages-local-banner" role="note">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="5" y="10" width="14" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
              </svg>
              <p>
                <strong>Saved in this browser only.</strong> Staff will not receive this note.
              </p>
            </div>
            <form id="messages-request-form" onSubmit={submitRequest}>
              <div className="messages-form-field">
                <label className="messages-field-label" htmlFor="messages-subject">
                  Subject
                </label>
                <input
                  id="messages-subject"
                  name="subject"
                  type="text"
                  maxLength="100"
                  pattern=".*\S.*"
                  placeholder="e.g. Details to remember about a report"
                  required
                  value={formValues.subject}
                  onChange={updateForm}
                  ref={subjectRef}
                />
              </div>
              <div className="messages-form-field">
                <label className="messages-field-label" htmlFor="messages-description">
                  Details
                </label>
                <textarea
                  id="messages-description"
                  name="description"
                  maxLength="1000"
                  placeholder="Add details for your own reference"
                  required
                  value={formValues.description}
                  onChange={updateForm}
                  ref={descriptionRef}
                />
              </div>
              <p className="messages-form-status" role="status" aria-live="polite" hidden={!status}>
                {status}
              </p>
              <button
                className="messages-send-button"
                type="submit"
                disabled={Boolean(initialRequests.error)}
              >
                Save note on this device
              </button>
            </form>
            <p className="messages-local-note">
              You can return here to review notes saved in this browser.
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}

export default MessagesPage
