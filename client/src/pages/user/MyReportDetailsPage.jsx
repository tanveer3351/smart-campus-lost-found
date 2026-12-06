import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { itemCategories } from '../../data/items.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import {
  getMyItem,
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

function MyReportDetailsPage() {
  const { itemId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const fallbackType = searchParams.get('type') === 'found' ? 'found' : 'lost'
  const photoInputRef = useRef(null)
  const saveLock = useRef(false)
  const photoLock = useRef(false)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [resource, setResource] = useState(null)
  const [values, setValues] = useState(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isPhotoPending, setIsPhotoPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const requestKey = `${itemId}:${reloadVersion}`
  const isLoading = resource?.key !== requestKey
  const item = resource?.key === requestKey ? resource.item : null
  const loadError =
    resource?.key === requestKey ? resource.error || '' : ''
  const isEditable = item?.moderationStatus === 'pending'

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
  }, [itemId, reloadVersion, requestKey])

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
        Back to My {isFound ? 'Found' : 'Lost'} Items
      </Link>
      <section className="my-report-summary" aria-labelledby="my-report-title">
        <div className="my-report-summary-copy">
          <p className="my-report-kind">{isFound ? 'Found report' : 'Lost report'}</p>
          <h1 id="my-report-title">{item.title}</h1>
          <p>
            Report status: <strong>{formatStatus(item.status)}</strong>
            {' · '}
            Review status: <strong>{formatStatus(item.moderationStatus)}</strong>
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

      {!isEditable && (
        <p className="my-report-readonly-note" role="status">
          This report can no longer be edited because moderation review has
          started or is complete.
        </p>
      )}

      <div className="my-report-content">
        <section className="my-report-photo-section" aria-label="Report photo">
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
                {itemCategories.map((category) => (
                  <option value={category} key={category}>
                    {category}
                  </option>
                ))}
              </select>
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
            <p><strong>Description:</strong> {item.description || 'No description provided.'}</p>
            <p><strong>Category:</strong> {item.category?.name || 'Unavailable'}</p>
            <p><strong>Location:</strong> {item.location || 'Unavailable'}</p>
            <p><strong>Date:</strong> {reportDate}</p>
            <p><strong>Submitted:</strong> {item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Unavailable'}</p>
            {item.keywords?.length > 0 && (
              <p><strong>Keywords:</strong> {item.keywords.join(', ')}</p>
            )}
            {!isFound && (
              <>
                <p><strong>Time range:</strong> {item.timeRange || 'Not specified'}</p>
                <p><strong>Color:</strong> {item.color || 'Not specified'}</p>
                <p><strong>Brand:</strong> {item.brand || 'Not specified'}</p>
              </>
            )}
            {isFound && (
              <p><strong>Condition:</strong> {formatStatus(item.condition || 'Not specified')}</p>
            )}
          </section>
        )}
      </div>
    </main>
  )
}

export default MyReportDetailsPage
