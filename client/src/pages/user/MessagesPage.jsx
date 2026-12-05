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
      error: 'Saved support requests could not be read or browser storage is unavailable.',
    }
  }
}

function MessagesPage() {
  useDashboardPageMetadata('Messages | Smart Campus Lost & Found', ['messages-page'])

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
      invalidInput?.setCustomValidity('Please enter a message before saving your request.')
      invalidInput?.reportValidity()
      return
    }

    if (initialRequests.error) {
      setStatus('This browser cannot save the request, so it was not stored.')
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
      setStatus('The request could not be saved in this browser.')
      return
    }

    setRequests(updatedRequests)
    setFormValues({ subject: '', description: '' })
    setStatus('Request saved locally only. It has not been sent to an administrator.')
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
          <span>
            <h1>Messages</h1>
            <p>Local support requests only. Chat is not connected.</p>
          </span>
        </header>

        <div className="messages-layout">
          <aside className="messages-conversations" aria-label="Saved support requests">
            <h2>LOCAL REQUEST HISTORY</h2>
            <h3>SAVED SUPPORT REQUESTS</h3>
            <p className="messages-list-empty" role="status" hidden={requests.length > 0}>
              No locally saved support requests.
            </p>
            <div className="messages-request-list" aria-live="polite">
              {requests.map((request) => (
                <article className="messages-request-item" key={request.id}>
                  <h4>{request.subject}</h4>
                  <p>Saved locally · not sent</p>
                </article>
              ))}
            </div>
          </aside>

          <section className="messages-request-panel" aria-labelledby="messages-request-title">
            <h2 id="messages-request-title">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v8M8 12h8" />
              </svg>
              Save a Support Request
            </h2>
            <p className="messages-request-intro">
              Save a note in this browser. It will not be sent to an administrator, and this page
              does not send or receive chat messages.
            </p>
            <form id="messages-request-form" onSubmit={submitRequest}>
              <label className="messages-visually-hidden" htmlFor="messages-subject">
                Subject
              </label>
              <input
                id="messages-subject"
                name="subject"
                type="text"
                maxLength="100"
                pattern=".*\S.*"
                placeholder="Subject"
                required
                value={formValues.subject}
                onChange={updateForm}
                ref={subjectRef}
              />
              <label className="messages-visually-hidden" htmlFor="messages-description">
                Describe why you need admin contact
              </label>
              <textarea
                id="messages-description"
                name="description"
                maxLength="1000"
                placeholder="Describe why you need admin contact"
                required
                value={formValues.description}
                onChange={updateForm}
                ref={descriptionRef}
              />
              <p className="messages-form-status" role="status" aria-live="polite" hidden={!status}>
                {status}
              </p>
              <button className="messages-send-button" type="submit" disabled={Boolean(initialRequests.error)}>
                Save Request
              </button>
            </form>
            <p className="messages-local-note">
              Requests are saved in this browser only. Real-time messaging and administrator
              notifications are not available.
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}

export default MessagesPage
