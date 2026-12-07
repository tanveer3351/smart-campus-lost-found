import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import useCategories from '../../hooks/useCategories.js'
import {
  createItemReport,
  removeItemPhoto,
  replaceItemPhoto,
} from '../../services/api/itemsService.js'
import { getRelatedLostReportId } from '../../utils/reportLinking.js'
import { getReportSubmissionMessage } from '../../utils/reportSubmissionMessage.js'
import '../../styles/report-form-sizing.css'

const locations = [
  'AB-V R-106',
  'Central Cafeteria',
  'Library Discussion Room 03',
]

const photoExtensionsByMime = new Map([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['image/webp', ['.webp']],
])
const maxPhotoSize = 5 * 1024 * 1024

function SmartModePanel() {
  const title = 'smart-mode-title'

  return (
    <section className="smart-mode-panel" aria-labelledby={title}>
      <div className="smart-mode-copy">
        <h2 id={title}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3v2" />
            <path d="M12 19v2" />
            <path d="m4.9 4.9 1.4 1.4" />
            <path d="m17.7 17.7 1.4 1.4" />
            <path d="M3 12h2" />
            <path d="M19 12h2" />
            <path d="m4.9 19.1 1.4-1.4" />
            <path d="m17.7 6.3 1.4-1.4" />
            <circle cx="12" cy="12" r="5" />
          </svg>
          AI Smart Mode <span>(Image only)</span>
        </h2>
        <p>
          Image-based AI assistance is not available yet. Enter the item
          details manually.
        </p>
        <p className="smart-mode-note">
          Reports are reviewed before they appear in public listings.
        </p>
      </div>
      <button className="smart-mode-toggle" type="button" disabled aria-describedby={title}>
        <span>Smart Mode unavailable</span>
      </button>
    </section>
  )
}

function FieldError({ id, children }) {
  return (
    <p className="report-field-error" id={id} hidden={!children}>
      {children}
    </p>
  )
}

function ReportItemForm({ isFound = false }) {
  const location = useLocation()
  const navigate = useNavigate()
  const relatedLostReportId = isFound
    ? getRelatedLostReportId(location.state)
    : null
  const dateField = isFound ? 'dateFound' : 'dateLost'
  const dateId = isFound ? 'date-found' : 'date-lost'
  const dateLabel = isFound ? 'DATE FOUND' : 'DATE LOST'
  const dateError = isFound
    ? 'Please select the date the item was found.'
    : 'Please select the date the item was lost.'
  const requiredFields = [
    { name: 'title', error: 'Please enter an item title.' },
    { name: 'category', error: 'Please select a category.' },
    { name: 'description', error: 'Please describe the item.' },
    { name: dateField, error: dateError },
    {
      name: 'location',
      error: isFound
        ? 'Please select where the item was found.'
        : 'Please select a possible location.',
    },
  ]
  const [values, setValues] = useState({
    title: '',
    category: '',
    description: '',
    keywords: '',
    color: '',
    brand: '',
    uniqueId: '',
    dateLost: '',
    dateFound: '',
    timeLost: '',
    timeFound: '',
    location: '',
    condition: 'Good',
    contactPreference: 'platform',
  })
  const [errors, setErrors] = useState({})
  const [photoError, setPhotoError] = useState('')
  const [submitStatus, setSubmitStatus] = useState('')
  const [submitStatusType, setSubmitStatusType] = useState('status')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissionComplete, setSubmissionComplete] = useState(false)
  const [submittedItemId, setSubmittedItemId] = useState(null)
  const [isPhotoActionPending, setIsPhotoActionPending] = useState(false)
  const [photoActionStatus, setPhotoActionStatus] = useState('')
  const [photoActionStatusType, setPhotoActionStatusType] = useState('status')
  const [photo, setPhoto] = useState(null)
  const photoInputRef = useRef(null)
  const uploadButtonRef = useRef(null)
  const fieldRefs = useRef({})
  const submissionLock = useRef(false)
  const photoActionLock = useRef(false)
  const auth = useAuth()
  const {
    categories,
    error: categoryLoadError,
    isLoading: isLoadingCategories,
    refetch: reloadCategories,
  } = useCategories()

  useEffect(() => {
    const previousTitle = document.title
    document.title = `Report ${isFound ? 'Found' : 'Lost'} Item | Smart Campus Lost & Found`
    return () => {
      document.title = previousTitle
    }
  }, [isFound])

  useEffect(() => {
    if (submitStatusType !== 'success' || !submissionComplete) {
      return undefined
    }

    const redirectTimeout = window.setTimeout(() => {
      navigate(isFound ? '/my-found-items' : '/my-lost-items', {
        replace: true,
      })
    }, 2000)

    return () => window.clearTimeout(redirectTimeout)
  }, [isFound, navigate, submissionComplete, submitStatusType])

  useEffect(() => {
    if (!photo) {
      return undefined
    }

    return () => URL.revokeObjectURL(photo.url)
  }, [photo])

  const updateSubmittedPhoto = async (action, file) => {
    if (!submittedItemId || photoActionLock.current) {
      return
    }

    photoActionLock.current = true
    setIsPhotoActionPending(true)
    setPhotoActionStatusType('status')
    setPhotoActionStatus(
      action === 'replace' ? 'Updating report photo...' : 'Removing report photo...',
    )

    try {
      if (action === 'replace') {
        const formData = new FormData()
        formData.append('photo', file, file.name)
        await replaceItemPhoto(submittedItemId, formData)
        setPhoto({ file, url: URL.createObjectURL(file) })
        setPhotoError('')
        if (photoInputRef.current) {
          photoInputRef.current.value = ''
        }
        setPhotoActionStatus('The report photo has been updated.')
      } else {
        await removeItemPhoto(submittedItemId)
        setPhoto(null)
        if (photoInputRef.current) {
          photoInputRef.current.value = ''
        }
        setPhotoActionStatus('The report photo has been removed.')
      }
    } catch (error) {
      setPhotoActionStatusType('error')
      setPhotoActionStatus(
        error?.message || 'The report photo could not be updated. Please try again.',
      )
    } finally {
      if (action === 'replace' && photoInputRef.current) {
        photoInputRef.current.value = ''
      }
      photoActionLock.current = false
      setIsPhotoActionPending(false)
    }
  }

  const updateValue = (name) => (event) => {
    setValues((currentValues) => ({
      ...currentValues,
      [name]: event.target.value,
    }))
    setErrors((currentErrors) => {
      const nextErrors = { ...currentErrors }
      delete nextErrors[name]
      return nextErrors
    })
    if (!submittedItemId) {
      setSubmitStatus('')
      setSubmissionComplete(false)
    }
  }

  const handlePhotoChange = (event) => {
    const [selectedPhoto] = event.target.files
    setPhotoError('')

    if (!selectedPhoto) {
      return
    }

    const fileName = selectedPhoto.name.toLowerCase()
    const extension = fileName.slice(fileName.lastIndexOf('.'))
    const hasAllowedType =
      photoExtensionsByMime.get(selectedPhoto.type)?.includes(extension) ?? false

    if (!hasAllowedType) {
      event.target.value = ''
      if (!submittedItemId) {
        setPhoto(null)
      }
      setPhotoError('Choose a JPG, PNG, or WebP image.')
      return
    }

    if (selectedPhoto.size > maxPhotoSize) {
      event.target.value = ''
      if (!submittedItemId) {
        setPhoto(null)
      }
      setPhotoError('The selected image must be 5MB or smaller.')
      return
    }

    if (submittedItemId) {
      void updateSubmittedPhoto('replace', selectedPhoto)
      return
    }

    setSubmitStatus('')
    setSubmissionComplete(false)
    setPhoto({
      file: selectedPhoto,
      url: URL.createObjectURL(selectedPhoto),
    })
  }

  const handleRemovePhoto = () => {
    if (submittedItemId) {
      void updateSubmittedPhoto('remove')
      return
    }

    if (photoInputRef.current) {
      photoInputRef.current.value = ''
    }
    setPhoto(null)
    setPhotoError('')
    setSubmitStatus('')
    setSubmissionComplete(false)
    uploadButtonRef.current?.focus()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (
      submissionLock.current ||
      isSubmitting ||
      submissionComplete ||
      submittedItemId
    ) {
      return
    }
    setSubmitStatus('')

    const nextErrors = {}
    let firstInvalidField

    requiredFields.forEach(({ name, error }) => {
      if (!values[name].trim()) {
        nextErrors[name] = error
        firstInvalidField ??= name
      }
    })

    setErrors(nextErrors)

    if (firstInvalidField) {
      fieldRefs.current[firstInvalidField]?.focus()
      return
    }

    if (auth.status !== 'authenticated') {
      setSubmitStatusType('error')
      setSubmitStatus('Sign in to submit an item report.')
      return
    }

    const formData = new FormData()
    formData.append('reportType', isFound ? 'found' : 'lost')
    formData.append('title', values.title.trim())
    formData.append('category', values.category)
    formData.append('description', values.description.trim())
    formData.append('keywords', values.keywords)
    formData.append('location', values.location)
    formData.append('occurrenceDate', values[dateField])
    formData.append('timeRange', values[isFound ? 'timeFound' : 'timeLost'])
    formData.append('color', values.color)
    formData.append('brand', values.brand)
    formData.append('condition', isFound ? values.condition : '')
    formData.append('uniqueIdentifier', isFound ? '' : values.uniqueId)
    formData.append('contactPreference', isFound ? 'platform' : values.contactPreference)
    if (relatedLostReportId) {
      formData.append('relatedLostReportId', relatedLostReportId)
    }
    if (photo) {
      formData.append('photo', photo.file, photo.file.name)
    }

    submissionLock.current = true
    setIsSubmitting(true)
    setSubmitStatusType('status')
    setSubmitStatus(
      photo
        ? 'Submitting your report and uploading the photo...'
        : 'Submitting your report...',
    )
    try {
      const result = await createItemReport(formData)
      setSubmittedItemId(
        typeof result?.item?.id === 'string' ? result.item.id : null,
      )
      setSubmissionComplete(true)
      setSubmitStatusType('success')
      setSubmitStatus(
        getReportSubmissionMessage(result?.item?.moderationStatus),
      )
    } catch (error) {
      setSubmitStatusType('error')
      setSubmitStatus(error?.message || 'Your report could not be submitted. Please try again.')
    } finally {
      submissionLock.current = false
      setIsSubmitting(false)
    }
  }

  const fieldProps = (name, errorId) => ({
    className: errors[name] ? 'is-invalid' : undefined,
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errorId,
    ref: (element) => {
      fieldRefs.current[name] = element
    },
    value: values[name],
    onChange: updateValue(name),
  })

  const renderCategoryOptions = () => (
    <>
      <option value="">
        {isLoadingCategories ? 'Loading categories...' : 'Select category'}
      </option>
      {categories.map(({ id, name }) => (
        <option value={name} key={id}>
          {name}
        </option>
      ))}
    </>
  )

  const renderCategoryLoadStatus = () => {
    if (categoryLoadError) {
      return (
        <p className="report-field-help" role="alert">
          Categories could not be loaded.{' '}
          <button type="button" onClick={reloadCategories}>Try again</button>
        </p>
      )
    }
    if (isLoadingCategories) {
      return <p className="report-field-help" role="status">Loading available categories...</p>
    }
    return categories.length === 0 ? (
      <p className="report-field-help" role="alert">
        No active categories are available right now.
      </p>
    ) : null
  }

  const renderLocationOptions = () => (
    <>
      <option value="">Select location</option>
      {locations.map((location) => (
        <option value={location} key={location}>
          {location}
        </option>
      ))}
    </>
  )

  const renderDescriptionHelp = () => (
    <p className="report-field-help" id="item-description-help">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
      </svg>
      {isFound
        ? 'Detailed descriptions help the owner identify their item.'
        : 'Detailed descriptions make it easier for people to recognize the item.'}
    </p>
  )

  const renderPhotoField = () => (
    <div className={`report-field${isFound ? ' report-found-photo' : ''}`}>
      <label htmlFor="report-photo-input">ACTUAL PHOTO</label>
      <input
        className="report-photo-input"
        id="report-photo-input"
        name="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        aria-describedby="report-photo-help report-photo-error"
        aria-invalid={photoError ? 'true' : undefined}
        ref={photoInputRef}
        disabled={isSubmitting || isPhotoActionPending}
        onChange={handlePhotoChange}
      />
      <button
        className="report-upload-area"
        type="button"
        aria-controls="report-photo-input"
        ref={uploadButtonRef}
        disabled={isSubmitting || isPhotoActionPending}
        onClick={() => photoInputRef.current?.click()}
      >
        <span className="report-upload-icon">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 16V4" />
            <path d="m7 9 5-5 5 5" />
            <path d="M20 16.5v2A2.5 2.5 0 0 1 17.5 21h-11A2.5 2.5 0 0 1 4 18.5v-2" />
          </svg>
        </span>
        <span className="report-upload-title">Click or touch to upload photo</span>
        <span className="report-upload-help" id="report-photo-help">
          JPG, PNG, WebP up to 5MB
        </span>
      </button>
      <p className="report-field-error" id="report-photo-error" role="alert" hidden={!photoError}>
        {photoError}
      </p>
      {photo && (
        <div className="report-photo-preview">
          <img
            className="report-photo-image"
            src={photo.url}
            alt={`Selected ${isFound ? 'found' : 'lost'} item preview`}
          />
          <div className="report-photo-preview-details">
            <span className="report-photo-name">{photo.file.name}</span>
            <div>
              <button
                className="report-photo-change"
                type="button"
                disabled={isSubmitting || isPhotoActionPending}
                onClick={() => photoInputRef.current?.click()}
              >
                Change photo
              </button>
              <button
                className="report-photo-remove"
                type="button"
                disabled={isSubmitting || isPhotoActionPending}
                onClick={handleRemovePhoto}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
      {submittedItemId && (
        <div className="report-photo-management">
          <p className="report-field-help">
            You can update or remove this photo while the report is pending review.
          </p>
          <p
            className="report-submit-status"
            role={photoActionStatusType === 'error' ? 'alert' : 'status'}
            aria-live={photoActionStatusType === 'error' ? 'assertive' : 'polite'}
            hidden={!photoActionStatus}
          >
            {photoActionStatus}
          </p>
        </div>
      )}
    </div>
  )

  const renderSubmitButton = () => (
    <button
      className="report-submit-button"
      type="submit"
      disabled={
        isSubmitting ||
        isPhotoActionPending ||
        submissionComplete ||
        Boolean(submittedItemId) ||
        isLoadingCategories ||
        Boolean(categoryLoadError) ||
        categories.length === 0 ||
        auth.status !== 'authenticated'
      }
      aria-busy={isSubmitting}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </svg>
      {isSubmitting
        ? 'SUBMITTING REPORT...'
        : `SUBMIT ${isFound ? 'FOUND' : 'LOST'} ITEM REPORT`}
    </button>
  )

  return (
    <div className={`report-form-page${isFound ? ' report-found-page' : ''}`}>
      <div className="report-form-main">
        <div className="report-form-shell">
          <div className="report-page-heading">
            <Link
              className="report-back-button"
              to={isFound ? '/found-items' : '/lost-items'}
              aria-label={`Back to ${isFound ? 'Found' : 'Lost'} Items`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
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
            </Link>
            <div>
              <h1>Report {isFound ? 'Found' : 'Lost'} Item</h1>
              <p>
                {isFound
                  ? 'Help return this item to its rightful owner'
                  : 'Fill in details to help us find your item'}
              </p>
            </div>
          </div>

          <SmartModePanel />

          <form className="report-form-card" noValidate onSubmit={handleSubmit}>
            {isFound ? (
              <div className="report-form-grid report-found-grid">
                <div className="report-field report-field-half">
                  <label htmlFor="item-title">
                    ITEM TITLE <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="item-title"
                    name="title"
                    type="text"
                    placeholder="e.g. Black Wallet"
                    required
                    {...fieldProps('title', 'item-title-error')}
                  />
                  <FieldError id="item-title-error">{errors.title}</FieldError>
                </div>

                <div className="report-field report-field-half">
                  <label htmlFor="item-category">
                    CATEGORY <span aria-hidden="true">*</span>
                  </label>
                  <select
                    id="item-category"
                    name="category"
                    required
                    disabled={isLoadingCategories || Boolean(categoryLoadError) || categories.length === 0}
                    {...fieldProps('category', 'item-category-error')}
                  >
                    {renderCategoryOptions()}
                  </select>
                  <FieldError id="item-category-error">{errors.category}</FieldError>
                  {renderCategoryLoadStatus()}
                </div>

                <div className="report-field report-field-full">
                  <label htmlFor="item-description">
                    DESCRIPTION <span aria-hidden="true">*</span>
                  </label>
                  <textarea
                    id="item-description"
                    name="description"
                    rows="4"
                    placeholder="Describe the item in detail..."
                    required
                    {...fieldProps(
                      'description',
                      'item-description-help item-description-error',
                    )}
                  />
                  <FieldError id="item-description-error">
                    {errors.description}
                  </FieldError>
                  {renderDescriptionHelp()}
                </div>

                <div className="report-field report-field-full">
                  <label htmlFor="item-keywords">KEYWORDS (COMMA SEPARATED)</label>
                  <input
                    id="item-keywords"
                    name="keywords"
                    type="text"
                    placeholder="e.g. wallet, black, leather"
                    value={values.keywords}
                    onChange={updateValue('keywords')}
                  />
                </div>

                <div className="report-field report-field-third">
                  <label htmlFor="item-color">COLOR</label>
                  <input
                    id="item-color"
                    name="color"
                    type="text"
                    placeholder="e.g. Black"
                    value={values.color}
                    onChange={updateValue('color')}
                  />
                </div>

                <div className="report-field report-field-third">
                  <label htmlFor="item-brand">BRAND</label>
                  <input
                    id="item-brand"
                    name="brand"
                    type="text"
                    placeholder="e.g. Nike"
                    value={values.brand}
                    onChange={updateValue('brand')}
                  />
                </div>

                <div className="report-field report-field-third">
                  <label htmlFor="item-condition">CONDITION</label>
                  <select
                    id="item-condition"
                    name="condition"
                    value={values.condition}
                    onChange={updateValue('condition')}
                  >
                    <option value="Good">Good</option>
                    <option value="Excellent">Excellent</option>
                    <option value="Fair">Fair</option>
                    <option value="Poor">Poor</option>
                  </select>
                </div>

                <div className="report-field report-field-third">
                  <label htmlFor={dateId}>
                    {dateLabel} <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={dateId}
                    name={dateField}
                    type="date"
                    required
                    {...fieldProps(dateField, `${dateId}-error`)}
                  />
                  <FieldError id={`${dateId}-error`}>{errors[dateField]}</FieldError>
                </div>

                <div className="report-field report-field-third">
                  <label htmlFor="time-found">TIME FOUND</label>
                  <input
                    id="time-found"
                    name="timeFound"
                    type="time"
                    value={values.timeFound}
                    onChange={updateValue('timeFound')}
                  />
                </div>

                <div className="report-field report-field-third">
                  <label htmlFor="item-location">
                    LOCATION FOUND <span aria-hidden="true">*</span>
                  </label>
                  <select
                    id="item-location"
                    name="location"
                    required
                    {...fieldProps('location', 'item-location-error')}
                  >
                    {renderLocationOptions()}
                  </select>
                  <FieldError id="item-location-error">{errors.location}</FieldError>
                </div>
              </div>
            ) : (
              <>
                <section className="report-form-section" aria-labelledby="basic-information-title">
                  <div className="report-section-heading">
                    <span className="report-section-number">1</span>
                    <h2 id="basic-information-title">BASIC INFORMATION</h2>
                  </div>

                  <div className="report-form-grid report-basic-grid">
                    <div className="report-field">
                      <label htmlFor="item-title">
                        ITEM TITLE <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="item-title"
                        name="title"
                        type="text"
                        placeholder="e.g. Blue iPhone 14 Pro"
                        required
                        {...fieldProps('title', 'item-title-error')}
                      />
                      <FieldError id="item-title-error">{errors.title}</FieldError>
                    </div>

                    <div className="report-field">
                      <label htmlFor="item-category">
                        CATEGORY <span aria-hidden="true">*</span>
                      </label>
                      <select
                        id="item-category"
                        name="category"
                        required
                        disabled={isLoadingCategories || Boolean(categoryLoadError) || categories.length === 0}
                        {...fieldProps('category', 'item-category-error')}
                      >
                        {renderCategoryOptions()}
                      </select>
                      <FieldError id="item-category-error">{errors.category}</FieldError>
                      {renderCategoryLoadStatus()}
                    </div>

                    <div className="report-field report-field-full">
                      <label htmlFor="item-description">
                        DESCRIPTION <span aria-hidden="true">*</span>
                      </label>
                      <textarea
                        id="item-description"
                        name="description"
                        rows="4"
                        placeholder="Describe your item in detail — color, brand, distinguishing marks, contents..."
                        required
                        {...fieldProps(
                          'description',
                          'item-description-help item-description-error',
                        )}
                      />
                      <FieldError id="item-description-error">
                        {errors.description}
                      </FieldError>
                      {renderDescriptionHelp()}
                    </div>

                    <div className="report-field report-field-full">
                      <label htmlFor="item-keywords">KEYWORDS (COMMA SEPARATED)</label>
                      <input
                        id="item-keywords"
                        name="keywords"
                        type="text"
                        placeholder="e.g. phone, blue, iphone, case"
                        value={values.keywords}
                        onChange={updateValue('keywords')}
                      />
                    </div>

                    <div className="report-field">
                      <label htmlFor="item-color">COLOR</label>
                      <input
                        id="item-color"
                        name="color"
                        type="text"
                        placeholder="e.g. Blue"
                        value={values.color}
                        onChange={updateValue('color')}
                      />
                    </div>
                    <div className="report-field">
                      <label htmlFor="item-brand">BRAND</label>
                      <input
                        id="item-brand"
                        name="brand"
                        type="text"
                        placeholder="e.g. Apple"
                        value={values.brand}
                        onChange={updateValue('brand')}
                      />
                    </div>
                    <div className="report-field">
                      <label htmlFor="item-unique-id">UNIQUE ID</label>
                      <input
                        id="item-unique-id"
                        name="uniqueId"
                        type="text"
                        placeholder="e.g. Serial #"
                        value={values.uniqueId}
                        onChange={updateValue('uniqueId')}
                      />
                    </div>
                  </div>
                </section>

                <section className="report-form-section" aria-labelledby="location-time-title">
                  <div className="report-section-heading">
                    <span className="report-section-number">2</span>
                    <h2 id="location-time-title">LOCATION &amp; TIME</h2>
                  </div>

                  <div className="report-form-grid">
                    <div className="report-field">
                      <label htmlFor={dateId}>
                        {dateLabel} <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id={dateId}
                        name={dateField}
                        type="date"
                        required
                        {...fieldProps(dateField, `${dateId}-error`)}
                      />
                      <FieldError id={`${dateId}-error`}>{errors[dateField]}</FieldError>
                    </div>
                    <div className="report-field">
                      <label htmlFor="time-lost">APPROXIMATE TIME LOST</label>
                      <input
                        id="time-lost"
                        name="timeLost"
                        type="time"
                        value={values.timeLost}
                        onChange={updateValue('timeLost')}
                      />
                    </div>
                    <div className="report-field">
                      <label htmlFor="item-location">
                        POSSIBLE LOCATION <span aria-hidden="true">*</span>
                      </label>
                      <select
                        id="item-location"
                        name="location"
                        required
                        {...fieldProps('location', 'item-location-error')}
                      >
                        {renderLocationOptions()}
                      </select>
                      <FieldError id="item-location-error">{errors.location}</FieldError>
                    </div>
                  </div>
                </section>

                <section className="report-form-section report-additional-section" aria-labelledby="additional-information-title">
                  <div className="report-section-heading">
                    <span className="report-section-number">3</span>
                    <h2 id="additional-information-title">ADDITIONAL INFORMATION</h2>
                  </div>
                  {renderPhotoField()}

                  <div className="report-field report-contact-field">
                    <label htmlFor="contact-preference">CONTACT PREFERENCE</label>
                    <select
                      id="contact-preference"
                      name="contactPreference"
                      value={values.contactPreference}
                      onChange={updateValue('contactPreference')}
                    >
                      <option value="platform">Platform Messaging</option>
                      <option value="email">Email</option>
                      <option value="phone">Phone</option>
                    </select>
                  </div>
                </section>
              </>
            )}

            {isFound && renderPhotoField()}
            {auth.status !== 'authenticated' && auth.status !== 'loading' && (
              <p className="report-submit-status" role="note">
                Sign in to submit a report.{' '}
                <Link to="/login" state={{ from: location }}>
                  Log in
                </Link>
              </p>
            )}
            <p
              className={`report-submit-status is-${submitStatusType}`}
              role={submitStatusType === 'error' ? 'alert' : 'status'}
              aria-live={submitStatusType === 'error' ? 'assertive' : 'polite'}
              hidden={!submitStatus}
            >
              {submitStatus}
            </p>
            {renderSubmitButton()}
          </form>
        </div>
      </div>
    </div>
  )
}

export default ReportItemForm
