import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import { submitClaim } from '../../services/api/claimsService.js'
import { getItem } from '../../services/api/itemsService.js'
import { toItemViewModel } from './itemPresentation.js'
import '../../styles/item-pages.css'
import '../../styles/claims-admin.css'

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  )
}

function CategoryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41 13.4 20.6a2 2 0 0 1-2.82 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
      <path d="M7 7h.01" />
    </svg>
  )
}

function TimeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function ConditionIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
    </svg>
  )
}

function ReporterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
    </svg>
  )
}

function DetailFact({ className, id, label, value, icon: Icon }) {
  return (
    <article className="found-item-fact found-item-hover-card">
      <span className={`found-item-fact-icon ${className}`} aria-hidden="true">
        <Icon />
      </span>
      <span className="found-item-fact-copy">
        <span className="found-item-fact-label">{label}</span>
        <span
          id={id}
          className={`found-item-fact-value${className === 'condition-icon' ? ' is-hidden' : ''}`}
        >
          {value}
        </span>
      </span>
    </article>
  )
}

function ItemDetailsPage({ kind }) {
  const isFound = kind === 'found'
  const pageName = isFound ? 'Found' : 'Lost'
  const auth = useAuth()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const itemId = searchParams.get('item')
  const [resource, setResource] = useState(null)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [claimDetails, setClaimDetails] = useState('')
  const [claimPending, setClaimPending] = useState(false)
  const [claimSubmitted, setClaimSubmitted] = useState(false)
  const [claimStateItemId, setClaimStateItemId] = useState('')
  const [claimError, setClaimError] = useState('')
  const [claimNotice, setClaimNotice] = useState('')
  const claimLock = useRef(false)
  const requestKey = JSON.stringify([itemId, kind, reloadVersion])
  const isLoading = Boolean(itemId) && resource?.key !== requestKey
  const item = resource?.key === requestKey ? resource.item : null
  const loadError =
    resource?.key === requestKey ? resource.error : ''
  const directoryPath = isFound ? '/found-items' : '/lost-items'
  const canSubmitClaim =
    isFound && item?.status?.toLowerCase() === 'unclaimed'
  const isClaimSubmitted =
    claimSubmitted && claimStateItemId === item?.id
  const visibleClaimError =
    claimStateItemId === item?.id ? claimError : ''

  const handleClaimSubmit = async (event) => {
    event.preventDefault()
    if (
      !item ||
      !canSubmitClaim ||
      !auth.authenticated ||
      claimLock.current ||
      !claimDetails.trim()
    ) {
      return
    }

    claimLock.current = true
    setClaimPending(true)
    setClaimStateItemId(item.id)
    setClaimSubmitted(false)
    setClaimError('')
    setClaimNotice('')
    try {
      await submitClaim({ itemId: item.id, details: claimDetails.trim() })
      setClaimStateItemId(item.id)
      setClaimSubmitted(true)
      setClaimDetails('')
      setClaimNotice('Your claim was submitted for review.')
    } catch (error) {
      setClaimStateItemId(item.id)
      setClaimError(error?.message || 'Your claim could not be submitted.')
    } finally {
      claimLock.current = false
      setClaimPending(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    if (!itemId) {
      return () => {
        active = false
        controller.abort()
      }
    }

    getItem(itemId, { signal: controller.signal })
      .then((result) => {
        if (!active) {
          return
        }
        const nextItem =
          result?.item?.reportType === kind
            ? toItemViewModel(result.item)
            : null
        setResource({ key: requestKey, item: nextItem, error: '' })
      })
      .catch((error) => {
        if (!active || error?.code === 'REQUEST_ABORTED') {
          return
        }
        setResource({
          key: requestKey,
          item: null,
          error:
            error?.status === 404
              ? ''
              : error?.message || 'Item details could not be loaded.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [itemId, kind, reloadVersion, requestKey])

  useEffect(() => {
    document.title = item
      ? `${item.title} | ${pageName} Item | Smart Campus Lost & Found`
      : `${pageName} Item Details | Smart Campus Lost & Found`
  }, [item, pageName])

  if (isLoading) {
    return (
      <div className={`${isFound ? 'found' : 'lost'}-item-detail-page`}>
        <div className="found-item-details-main">
          <p className="item-detail-load-status" role="status">
            Loading {pageName.toLowerCase()} item details...
          </p>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className={`${isFound ? 'found' : 'lost'}-item-detail-page`}>
        <div className="found-item-details-main">
          <section className="found-item-not-found" role="alert">
            <h1>{pageName} item unavailable</h1>
            <p>{loadError}</p>
            <button type="button" onClick={() => setReloadVersion((version) => version + 1)}>
              Try again
            </button>
            <Link to={directoryPath}>Return to {pageName} Items</Link>
          </section>
        </div>
      </div>
    )
  }

  if (!item) {
    return (
      <div
        className={`${isFound ? 'found' : 'lost'}-item-detail-page`}
      >
        <div className="found-item-details-main">
          <section
            className="found-item-not-found"
            id={isFound ? 'found-item-not-found' : 'lost-item-not-found'}
            role="status"
          >
            <h1>{pageName} item unavailable</h1>
            <p>This item link is invalid or the item is no longer listed.</p>
            <Link to={directoryPath}>Return to {pageName} Items</Link>
          </section>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`${isFound ? 'found' : 'lost'}-item-detail-page`}
    >
      <div className="found-item-details-main">
        <section
          className="found-item-hero"
          id={isFound ? 'found-item-hero' : 'lost-item-hero'}
          aria-labelledby={isFound ? 'found-item-title' : 'lost-item-title'}
        >
          <div className="found-item-shell">
            <Link className="found-item-back" to={directoryPath}>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m15 18-6-6 6-6" />
                <path d="M20 12H9" />
              </svg>
              Back to {pageName} Items Directory
            </Link>

            <div className="found-item-title-row">
              <div className="found-item-title-copy">
                <div className="found-item-badges">
                  <span
                    className={`found-item-kind${isFound ? '' : ' lost-item-kind'}`}
                  >
                    {pageName} Item
                  </span>
                  <span
                    className={`found-item-status ${item.statusClass}`}
                    id={isFound ? 'found-item-status' : 'lost-item-status'}
                  >
                    {item.status}
                  </span>
                </div>
                <h1 id={isFound ? 'found-item-title' : 'lost-item-title'}>
                  {item.title}
                </h1>
              </div>
              <p className="found-item-views">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <span
                  id={isFound ? 'found-item-view-count' : 'lost-item-view-count'}
                >
                  {item.views}
                </span>{' '}
                views
              </p>
            </div>
          </div>
        </section>

        <section
          className="found-item-detail-content"
          id={
            isFound ? 'found-item-detail-content' : 'lost-item-detail-content'
          }
          aria-label={`${pageName} item details`}
        >
          <div className="found-item-shell found-item-layout">
            <div className="found-item-image-card">
              {item.photoUrl ? (
                <>
                  <img
                    id={isFound ? 'found-item-image' : 'lost-item-image'}
                    src={item.photoUrl}
                    alt={`${item.title} report`}
                    onError={(event) => {
                      event.currentTarget.hidden = true
                      const fallback = event.currentTarget.nextElementSibling
                      if (fallback) {
                        fallback.hidden = false
                      }
                    }}
                  />
                  <span className="item-detail-photo-fallback" hidden>
                    Photo unavailable
                  </span>
                </>
              ) : (
                <span className="item-detail-photo-fallback">
                  No photo available
                </span>
              )}
            </div>

            <div className="found-item-information">
              <section className="found-item-description">
                <h2>Description</h2>
                <p id={isFound ? 'found-item-description' : 'lost-item-description'}>
                  {isFound ? item.detailDescription : item.description}
                </p>
                {!isFound && (
                  <>
                    <div className="lost-item-keyword-divider" aria-hidden="true" />
                    <ul
                      className="lost-item-keywords"
                      id="lost-item-keywords"
                      aria-label="Item keywords"
                    >
                      {item.keywords.map((keyword) => (
                        <li key={keyword}>{keyword}</li>
                      ))}
                    </ul>
                  </>
                )}
              </section>

              <div className="found-item-facts">
                <DetailFact
                  className="location-icon"
                  id={isFound ? 'found-item-location' : 'lost-item-location'}
                  label={isFound ? 'Location Found' : 'Possible Location'}
                  value={item.location}
                  icon={LocationIcon}
                />
                <DetailFact
                  className="date-icon"
                  id={isFound ? 'found-item-date' : 'lost-item-date'}
                  label={isFound ? 'Date Found' : 'Date Lost'}
                  value={item.date}
                  icon={CalendarIcon}
                />
                <DetailFact
                  className="category-icon"
                  id={isFound ? 'found-item-category' : 'lost-item-category'}
                  label="Category"
                  value={item.category}
                  icon={CategoryIcon}
                />
                {isFound ? (
                  <DetailFact
                    className="condition-icon"
                    id="found-item-condition"
                    label="Condition"
                    value={item.condition}
                    icon={ConditionIcon}
                  />
                ) : (
                  <DetailFact
                    className="time-icon"
                    id="lost-item-time"
                    label="Time Range"
                    value={item.timeRange}
                    icon={TimeIcon}
                  />
                )}
              </div>

              {!isFound && (
                <section
                  className="lost-item-specifications found-item-hover-card"
                  aria-labelledby="lost-item-specifications-title"
                >
                  <h2 id="lost-item-specifications-title">
                    Additional Specifications
                  </h2>
                  <div className="lost-item-specification-values">
                    <div>
                      <span>Color</span>
                      <strong id="lost-item-color">{item.color}</strong>
                    </div>
                    <div>
                      <span>Brand</span>
                      <strong id="lost-item-brand">{item.brand}</strong>
                    </div>
                  </div>
                </section>
              )}

              <section
                className="found-item-reporter found-item-hover-card"
                aria-label="Reporter details"
              >
                <span className="found-item-reporter-icon" aria-hidden="true">
                  <ReporterIcon />
                </span>
                <span className="found-item-reporter-copy">
                  {isFound ? (
                    <>
                      <span id="found-item-reporter">Reporter details hidden</span>
                      <span id="found-item-reported-date">
                        Turned in on {item.date}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>Reporter details hidden</span>
                      <span>Reporter contact is unavailable in this demo</span>
                    </>
                  )}
                </span>
                {!isFound && (
                  <Link className="lost-item-found-button" to="/report-found-item">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    Found this?
                  </Link>
                )}
              </section>

                {canSubmitClaim && (
                  <section
                    className="item-claim-panel found-item-hover-card"
                    aria-labelledby="item-claim-title"
                  >
                    <h2 id="item-claim-title">Is this your item?</h2>
                    {isClaimSubmitted ? (
                      <>
                        <p className="item-claim-success" role="status">
                          {claimNotice} You can follow its progress in My Claims.
                        </p>
                        <Link className="item-claim-link" to="/my-claims">
                          View My Claims
                        </Link>
                      </>
                    ) : auth.loading ? (
                      <p role="status">Checking your sign-in status...</p>
                    ) : !auth.authenticated ? (
                      <>
                        <p>Sign in to submit a claim. A reviewer may ask for details to verify ownership.</p>
                        <Link
                          className="item-claim-link"
                          to="/login"
                          state={{ from: location }}
                        >
                          Sign in to claim
                        </Link>
                      </>
                    ) : (
                      <form className="item-claim-form" onSubmit={handleClaimSubmit}>
                        <p>
                          Describe identifying information that can help verify this item belongs
                          to you. Do not include passwords or sensitive account information.
                        </p>
                        <label htmlFor="item-claim-details">Claim details</label>
                        <textarea
                          id="item-claim-details"
                          required
                          maxLength={3000}
                          value={claimDetails}
                          onChange={(event) => {
                            setClaimDetails(event.target.value)
                            setClaimError('')
                          }}
                        />
                        {visibleClaimError && <p className="item-claim-error" role="alert">{visibleClaimError}</p>}
                        <button type="submit" disabled={claimPending}>
                          {claimPending ? 'Submitting claim...' : 'Submit claim'}
                        </button>
                      </form>
                    )}
                  </section>
                )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default ItemDetailsPage
