import { Link } from 'react-router-dom'
import Reveal from '../common/Reveal.jsx'
import '../../styles/item-card.css'

function ItemCard({ item, kind, hidden, to, isOwner = false }) {
  const isFound = kind === 'found'
  const detailPath = isFound ? '/found-item-details' : '/lost-item-details'
  const moderationStatus = item.moderationStatus || 'Unavailable'
  const moderationStatusClass = String(moderationStatus)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const cardClasses = [
    'lost-boxes',
    isFound ? 'found-boxes' : '',
    'lost-items-card',
    isOwner ? 'my-report-item-card' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Reveal
      as={Link}
      className={cardClasses}
      to={to || `${detailPath}?item=${encodeURIComponent(item.id)}`}
      aria-label={`View details for ${item.title}`}
      hidden={hidden}
    >
      <div className={item.imageClass}>
        {item.photoUrl ? (
          <>
            <img
              className="item-listing-photo"
              src={item.photoUrl}
              alt={`${item.title} report`}
              loading="lazy"
              onError={(event) => {
                event.currentTarget.hidden = true
                const fallback = event.currentTarget.nextElementSibling
                if (fallback) {
                  fallback.hidden = false
                }
              }}
            />
            <span className="item-listing-photo-fallback" hidden>
              Photo unavailable
            </span>
          </>
        ) : (
          <span className="item-listing-photo-fallback">
            No photo available
          </span>
        )}
        <div className="img-flages">
          {isFound ? (
            <>
              <span className="found-flag">Found</span>
              <span className={`${item.cardStatusClass} status-flag`}>
                {item.status}
              </span>
              {!isOwner && (
                <span
                  className="hidden-flag"
                  aria-label="Sensitive description hidden"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <use href="#found-icon-lock" />
                  </svg>
                  Hidden
                </span>
              )}
            </>
          ) : (
            <>
              <span className="lost-flag">Lost</span>
              <span className={`status-flag ${item.cardStatusClass}`}>
                {item.status}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="item-detail">
        <h3>{item.title}</h3>
        {isOwner && (
          <p className="my-report-review-status">
            <span>Submitted {item.submissionDate}</span>
            <span className={`my-report-review-label is-${moderationStatusClass}`}>
              Review: {moderationStatus}
            </span>
          </p>
        )}
        <p>{item.description}</p>
        <div className="item-icons">
          <div className="item-location">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <use href="#lost-icon-location" />
            </svg>
            <p>{item.location}</p>
          </div>
          <div className="item-time">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <use href="#lost-icon-calendar" />
            </svg>
            <p>{item.date}</p>
          </div>
          <div className="icon-catagory">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <use href="#lost-icon-category" />
            </svg>
            <p>{item.category}</p>
          </div>
        </div>
        <div className="card-footer">
          <div className="views">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <use href="#lost-icon-views" />
            </svg>
            <p>{item.views} views</p>
          </div>
          <div className="view-details">
            <p>View Details</p>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <use href="#lost-icon-arrow" />
            </svg>
          </div>
        </div>
      </div>
    </Reveal>
  )
}

export default ItemCard
