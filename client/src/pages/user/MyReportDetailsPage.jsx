import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import useCategories from '../../hooks/useCategories.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import {
  createItemViewVisitId,
  getMyItem,
  recordItemView,
  removeItemPhoto,
  replaceItemPhoto,
  updateItemReport,
} from '../../services/api/itemsService.js'

const photoExtensions = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
}
const maxPhotoSize = 5 * 1024 * 1024
const editableFields = [
  'title',
  'category',
  'description',
  'keywords',
  'location',
  'occurrenceDate',
  'timeRange',
  'color',
  'brand',
  'condition',
]

function formValues(item) {
  return {
    title: item.title || '',
    category: item.category?.name || '',
    description: item.description || '',
    keywords: Array.isArray(item.keywords) ? item.keywords.join(', ') : '',
    location: item.location || '',
    occurrenceDate: item.occurrenceDate || '',
    timeRange: item.timeRange || '',
    color: item.color || '',
    brand: item.brand || '',
    condition: item.condition || '',
  }
}

function formatStatus(value) {
  return String(value || 'unknown')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function statusClass(value) {
  return String(value || 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function MyReportDetailsPage() {
  const { itemId = '' } = useParams()
  const location = useLocation()
  const [viewVisitId] = useState(createItemViewVisitId)
  const [searchParams] = useSearchParams()
  const fallbackType = searchParams.get('type') === 'found' ? 'found' : 'lost'
  const photoInputRef = useRef(null)
  const saveLock = useRef(false)
  const photoLock = useRef(false)
  const [reloadVersion, setReloadVersion] = useState(0)
  const {
    categories,
    error: categoryLoadError,
    isLoading: isLoadingCategories,
    refetch: reloadCategories,
  } = useCategories()
  const [viewTrackingErrorKey, setViewTrackingErrorKey] = useState('')
  const [resource, setResource] = useState(null)
  const [values, setValues] = useState(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isPhotoPending, setIsPhotoPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const requestKey = `${itemId}:${reloadVersion}`
  const viewVisitKey = `${viewVisitId}:owner:${itemId}:${location.key}`
  const isLoading = resource?.key !== requestKey
  const item = resource?.key === requestKey ? resource.item : null
  const loadError =
    resource?.key === requestKey ? resource.error || '' : ''
  const isEditable = item?.moderationStatus === 'pending'
  const availableCategories =
    item?.category?.name
      && !categories.some(({ name }) => name === item.category.name)
      ? [
          {
            id: `current-${item.category.name}`,
            name: item.category.name,
            isActive: isLoadingCategories || Boolean(categoryLoadError),
          },
          ...categories,
        ]
      : categories

  useDashboardPageMetadata(
    `${item?.title || 'Report Details'} | Smart Campus Lost & Found`,
    ['my-lost-items-page'],
  )

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    getMyItem(itemId, { signal: controller.signal })
      .then((response) => {
        if (!active) {
          return
        }
        const nextItem = response?.item ?? null
        setResource({ key: requestKey, item: nextItem, error: '' })
        setValues(nextItem ? formValues(nextItem) : null)
        if (nextItem) {
          recordItemView(itemId, viewVisitKey, {
            authenticated: true,
          })
            .then((viewResult) => {
              const views = viewResult?.item?.views
              if (!active || !Number.isSafeInteger(views)) {
                return
              }
              setViewTrackingErrorKey((current) =>
                current === viewVisitKey ? '' : current,
              )
              setResource((current) =>
                current?.key === requestKey && current.item
                  ? { ...current, item: { ...current.item, views } }
                  : current,
              )
            })
            .catch(() => {
              if (active) {
                setViewTrackingErrorKey(viewVisitKey)
              }
            })
        }
      })
      .catch((requestError) => {
        if (!active || requestError?.code === 'REQUEST_ABORTED') {
          return
        }
        setResource({
          key: requestKey,
          item: null,
          error:
            requestError?.message || 'Your report could not be loaded.',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [itemId, location.key, reloadVersion, requestKey, viewVisitKey])

  useEffect(() => {
    document.title = `${item?.title || 'Report Details'} | Smart Campus Lost & Found`
  }, [item])

  const refreshItem = () => setReloadVersion((version) => version + 1)

  const handleSave = async (event) => {
    event.preventDefault()
    if (!item || !values || saveLock.current || !isEditable) {
      return
    }

    const originalValues = formValues(item)
    const patch = {}
    for (const field of editableFields) {
      if (values[field] !== originalValues[field]) {
        patch[field] = values[field]
      }
    }
    if (Object.keys(patch).length === 0) {
      setIsEditing(false)
      setNotice('No report details were changed.')
      setError('')
      return
    }

    saveLock.current = true
    setIsSaving(true)
    setError('')
    setNotice('')
    try {
      await updateItemReport(item.id, patch)
      setNotice('Your report has been updated.')
      setIsEditing(false)
      refreshItem()
    } catch (requestError) {
      setError(
        requestError?.message || 'Your report could not be updated. Try again.',
      )
    } finally {
      saveLock.current = false
      setIsSaving(false)
    }
  }

  const handlePhotoChange = async (event) => {
    const [file] = event.target.files || []
    if (!file || !item || !isEditable || photoLock.current) {
      return
    }

    const extension = file.name.toLowerCase().slice(file.name.lastIndexOf('.'))
    if (!photoExtensions[file.type]?.includes(extension)) {
      setError('Choose a JPG, PNG, or WebP image.')
      event.target.value = ''
      return
    }
    if (file.size > maxPhotoSize) {
      setError('The selected image must be 5MB or smaller.')
      event.target.value = ''
      return
    }

    photoLock.current = true
    setIsPhotoPending(true)
    setError('')
    setNotice('Uploading report photo...')
    const formData = new FormData()
    formData.append('photo', file, file.name)
    try {
      await replaceItemPhoto(item.id, formData)
      setNotice('The report photo has been updated.')
      refreshItem()
    } catch (requestError) {
      setNotice('')
      setError(
        requestError?.message ||
          'The report photo could not be updated. Please try again.',
      )
    } finally {
      photoLock.current = false
      setIsPhotoPending(false)
      if (photoInputRef.current) {
        photoInputRef.current.value = ''
      }
    }
  }

  const handlePhotoRemoval = async () => {
    if (!item || !isEditable || photoLock.current) {
      return
    }
    photoLock.current = true
    setIsPhotoPending(true)
    setError('')
    setNotice('Removing report photo...')
    try {
      await removeItemPhoto(item.id)
      setNotice('The report photo has been removed.')
      refreshItem()
    } catch (requestError) {
      setNotice('')
      setError(
        requestError?.message ||
          'The report photo could not be removed. Please try again.',
      )
    } finally {
      photoLock.current = false
      setIsPhotoPending(false)
    }
  }

  if (isLoading) {
    return (
      <main className="dashboard-main my-report-detail">
        <p role="status">Loading your report...</p>
      </main>
    )
  }

  if (loadError || !item) {
    return (
      <main className="dashboard-main my-report-detail">
        <Link to={fallbackType === 'found' ? '/my-found-items' : '/my-lost-items'}>
          Back to my reports
        </Link>
        <section className="my-report-state" role={loadError ? 'alert' : 'status'}>
          <h1>Report unavailable</h1>
          <p>{loadError || 'This report could not be found in your account.'}</p>
          {loadError && (
            <button type="button" onClick={refreshItem}>
              Try again
            </button>
          )}
        </section>
      </main>
    )
  }

  const isFound = item.reportType === 'found'
  const backPath = isFound ? '/my-found-items' : '/my-lost-items'
  const reportDate = item.occurrenceDate
    ? new Date(`${item.occurrenceDate}T00:00:00`).toLocaleDateString()
    : 'Date unavailable'

  return (
    <main className="dashboard-main my-report-detail">
      <Link className="my-report-back" to={backPath}>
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
        </svg>
        Back to My {isFound ? 'Found' : 'Lost'} Items
      </Link>
      <section className="my-report-summary" aria-labelledby="my-report-title">
        <div className="my-report-summary-copy">
          <p className="my-report-kind">{isFound ? 'Found report' : 'Lost report'}</p>
          <h1 id="my-report-title">{item.title}</h1>
          <div className="my-report-status-list" aria-label="Report statuses">
            <span className={`my-report-status-badge is-${statusClass(item.status)}`}>
              Report · {formatStatus(item.status)}
            </span>
            <span
              className={`my-report-status-badge is-${statusClass(item.moderationStatus)}`}
            >
              Review · {formatStatus(item.moderationStatus)}
            </span>
          </div>
          <p className="my-report-views">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
            {item.views ?? 0} views
          </p>
        </div>
        {isEditable && (
          <button
            type="button"
            className="my-report-edit-toggle"
            onClick={() => {
              setIsEditing((editing) => !editing)
              setError('')
              setNotice('')
              setValues(formValues(item))
            }}
          >
            {isEditing ? 'Cancel editing' : 'Edit report'}
          </button>
        )}
      </section>

      {notice && (
        <p className="my-report-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="my-report-error" role="alert">
          {error}
        </p>
      )}
      {viewTrackingErrorKey === viewVisitKey && (
        <p className="my-report-error" role="status">
          The view count could not be updated.
        </p>
      )}

      {!isEditable && (
        <p className="my-report-readonly-note" role="status">
          This report can no longer be edited because moderation review has
          started or is complete.
        </p>
      )}

      <div className="my-report-content">
        <section className="my-report-photo-section" aria-label="Report photo">
          <div className="my-report-section-heading">
            <span>VISUAL REFERENCE</span>
            <h2>Item photo</h2>
          </div>
          {item.photoUrl ? (
            <img
              className="my-report-photo"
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
          ) : null}
          <p className="item-detail-photo-fallback" hidden={Boolean(item.photoUrl)}>
            {item.photoUrl ? 'Photo unavailable' : 'No photo uploaded'}
          </p>
          {isEditable && (
            <div className="my-report-photo-actions">
              <label>
                {isPhotoPending ? 'Uploading...' : item.photoUrl ? 'Replace photo' : 'Add photo'}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isPhotoPending}
                  onChange={handlePhotoChange}
                />
              </label>
              {item.photoUrl && (
                <button
                  type="button"
                  disabled={isPhotoPending}
                  onClick={handlePhotoRemoval}
                >
                  Remove photo
                </button>
              )}
            </div>
          )}
        </section>

        {isEditing && values ? (
          <form className="my-report-edit-form" onSubmit={handleSave}>
            <label>
              Item title
              <input
                required
                maxLength={160}
                value={values.title}
                onChange={(event) =>
                  setValues((current) => ({ ...current, title: event.target.value }))
                }
              />
            </label>
            <label>
              Category
              <select
                required
                value={values.category}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    category: event.target.value,
                  }))
                }
              >
                <option value="">Select a category</option>
                {availableCategories.map((category) => (
                  <option value={category.name} key={category.id}>
                    {category.name}
                    {category.isActive === false ? ' (current, unavailable)' : ''}
                  </option>
                ))}
              </select>
              {categoryLoadError && (
                <p className="my-report-category-error" role="alert">
                  Available categories could not be loaded.{' '}
                  <button type="button" onClick={reloadCategories}>Try again</button>
                </p>
              )}
            </label>
            <label>
              Description
              <textarea
                required
                maxLength={5000}
                value={values.description}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Keywords (comma-separated)
              <input
                value={values.keywords}
                maxLength={1000}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    keywords: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Location
              <input
                required
                maxLength={160}
                value={values.location}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    location: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Date {isFound ? 'found' : 'lost'}
              <input
                required
                type="date"
                value={values.occurrenceDate}
                onChange={(event) =>
                  setValues((current) => ({
                    ...current,
                    occurrenceDate: event.target.value,
                  }))
                }
              />
            </label>
            {!isFound && (
              <>
                <label>
                  Time range
                  <input
                    maxLength={120}
                    value={values.timeRange}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        timeRange: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Color
                  <input
                    maxLength={80}
                    value={values.color}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, color: event.target.value }))
                    }
                  />
                </label>
                <label>
                  Brand
                  <input
                    maxLength={80}
                    value={values.brand}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, brand: event.target.value }))
                    }
                  />
                </label>
              </>
            )}
            {isFound && (
              <label>
                Condition
                <select
                  value={values.condition}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      condition: event.target.value,
                    }))
                  }
                >
                  <option value="">Not specified</option>
                  {['good', 'excellent', 'fair', 'poor'].map((condition) => (
                    <option value={condition} key={condition}>
                      {formatStatus(condition)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="my-report-edit-actions">
              <button type="submit" disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Save changes'}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setIsEditing(false)
                  setValues(formValues(item))
                  setError('')
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <section className="my-report-facts" aria-label="Report details">
            <div className="my-report-section-heading">
              <span>REPORT INFORMATION</span>
              <h2>Report details</h2>
            </div>
            <div className="my-report-description">
              <h3>Description</h3>
              <p>{item.description || 'No description provided.'}</p>
            </div>
            <dl className="my-report-fact-grid">
              <div>
                <dt>Category</dt>
                <dd>{item.category?.name || 'Unavailable'}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{item.location || 'Unavailable'}</dd>
              </div>
              <div>
                <dt>Date {isFound ? 'found' : 'lost'}</dt>
                <dd>{reportDate}</dd>
              </div>
              <div>
                <dt>Submitted</dt>
                <dd>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString()
                    : 'Unavailable'}
                </dd>
              </div>
              {!isFound && (
                <>
                  <div>
                    <dt>Time range</dt>
                    <dd>{item.timeRange || 'Not specified'}</dd>
                  </div>
                  <div>
                    <dt>Color</dt>
                    <dd>{item.color || 'Not specified'}</dd>
                  </div>
                  <div>
                    <dt>Brand</dt>
                    <dd>{item.brand || 'Not specified'}</dd>
                  </div>
                </>
              )}
              {isFound && (
                <div>
                  <dt>Condition</dt>
                  <dd>{formatStatus(item.condition || 'Not specified')}</dd>
                </div>
              )}
            </dl>
            {item.keywords?.length > 0 && (
              <div className="my-report-keywords">
                <h3>Keywords</h3>
                <p>{item.keywords.join(', ')}</p>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  )
}

export default MyReportDetailsPage
