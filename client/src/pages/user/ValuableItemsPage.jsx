import { useEffect, useRef, useState } from 'react'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import loadQrGenerator from '../../utils/qrCode.js'

const STORAGE_KEY = 'smartCampusValuableItems:IT65858595'
const initialFormValues = {
  name: '',
  category: '',
  identifier: '',
  description: '',
}

function readSavedItems() {
  let storedItems
  try {
    storedItems = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return {
      items: [],
      status: 'Your browser blocked local storage. Items cannot be saved on this device.',
      disableSubmit: false,
    }
  }
  if (!storedItems) return { items: [], status: '', disableSubmit: false }

  try {
    const items = JSON.parse(storedItems)
    if (
      !Array.isArray(items) ||
      !items.every(
        (item) =>
          item &&
          typeof item.name === 'string' &&
          typeof item.reference === 'string' &&
          typeof item.qrPayload === 'string' &&
          (!item.photoDataUrl || item.photoDataUrl.startsWith('data:image/jpeg;base64,')),
      )
    ) {
      throw new TypeError('Saved valuable items have an invalid format.')
    }

    return { items, status: '', disableSubmit: false }
  } catch {
    return {
      items: [],
      status:
        "Saved valuable items could not be read. Clear this browser's saved data before registering more items.",
      disableSubmit: true,
    }
  }
}

function createPhotoThumbnail(photoUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const maxDimension = 640
      const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('The selected photo could not be processed.'))
        return
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      try {
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      } catch (error) {
        reject(error)
      }
    }
    image.onerror = () => reject(new Error('The selected photo could not be processed.'))
    image.src = photoUrl
  })
}

function ValuableItemsPage() {
  useDashboardPageMetadata('Valuable Items | Smart Campus Lost & Found', [
    'valuable-items-page',
  ])

  const [savedData] = useState(readSavedItems)
  const [items, setItems] = useState(savedData.items)
  const [formValues, setFormValues] = useState(initialFormValues)
  const [photo, setPhoto] = useState(null)
  const [status, setStatus] = useState(savedData.status)
  const [qrResult, setQrResult] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const photoInputRef = useRef(null)
  const qrTitleRef = useRef(null)

  useEffect(() => {
    if (!photo) return undefined
    return () => URL.revokeObjectURL(photo.url)
  }, [photo])

  const updateForm = (event) => {
    setStatus(savedData.status)
    setFormValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  const clearPhoto = () => {
    setPhoto(null)
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  const choosePhoto = (file) => {
    setStatus(savedData.status)
    if (!file) {
      clearPhoto()
      return
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp']
    const validExtensions = ['.jpg', '.jpeg', '.png', '.webp']
    const fileName = file.name.toLowerCase()
    const hasValidType =
      validTypes.includes(file.type) ||
      validExtensions.some((extension) => fileName.endsWith(extension))
    if (!hasValidType || file.size > 5 * 1024 * 1024) {
      clearPhoto()
      setStatus('Choose a JPG, PNG, or WebP photo up to 5MB.')
      return
    }

    clearPhoto()
    setPhoto({ file, url: URL.createObjectURL(file) })
  }

  const generateQrResult = async (item) => {
    const qrcode = await loadQrGenerator()
    const qr = qrcode(0, 'M')
    qr.addData(item.qrPayload)
    qr.make()
    return {
      imageUrl: qr.createDataURL(7, 3),
      name: item.name,
      reference: item.reference,
    }
  }

  const showQr = async (item) => {
    try {
      setQrResult(await generateQrResult(item))
      setStatus(`QR code for ${item.name} is ready to download.`)
      qrTitleRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
        block: 'center',
      })
    } catch (error) {
      setStatus(`Could not create a QR code: ${error.message}`)
    }
  }

  const submitForm = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    setIsSubmitting(true)
    setStatus('')
    try {
      let photoDataUrl = ''
      if (photo) {
        try {
          photoDataUrl = await createPhotoThumbnail(photo.url)
        } catch {
          setStatus(
            'The selected photo could not be processed. Choose another image or remove the photo and try again.',
          )
          return
        }
      }

      const reference = `SCV-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`
      const itemName = formValues.name.trim()
      const item = {
        name: itemName,
        category: formValues.category,
        identifier: formValues.identifier.trim(),
        description: formValues.description.trim(),
        photoDataUrl,
        reference,
        createdAt: new Date().toISOString(),
        qrPayload: `mailto:info@iba-suk.edu.pk?subject=${encodeURIComponent(
          `Found ${itemName} (${reference})`,
        )}&body=${encodeURIComponent(
          `I found this valuable item: ${itemName}\nCategory: ${
            formValues.category || 'Not specified'
          }\nUnique ID: ${
            formValues.identifier.trim() || 'Not specified'
          }\nReference: ${reference}\nPlease contact the campus Lost & Found office.`,
        )}`,
      }

      let generatedQr
      try {
        generatedQr = await generateQrResult(item)
      } catch (error) {
        setStatus(`Could not create a QR code: ${error.message}`)
        return
      }

      setQrResult(generatedQr)
      const nextItems = [item, ...items]
      let isSaved = true
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems))
      } catch {
        isSaved = false
      }

      setItems(nextItems)
      setStatus(
        isSaved
          ? 'Item registered in this browser and QR code generated. Scanning the QR opens an email to the Lost & Found office.'
          : 'QR code generated, but this browser could not save the item. Download the QR now; it will not remain on this device.',
      )
      setFormValues(initialFormValues)
      clearPhoto()
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="dashboard-main valuable-main">
      <div className="valuable-content">
        <header className="valuable-page-heading">
          <span className="valuable-heading-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
            </svg>
          </span>
          <span>
            <h1>Register Valuable Item</h1>
            <p>
              Generate a QR label that opens an email to Lost &amp; Found. Item details stay in
              this browser only.
            </p>
          </span>
        </header>

        <form className="valuable-form" id="valuable-item-form" onSubmit={submitForm}>
          <section className="valuable-panel valuable-details-panel" aria-labelledby="valuable-details-title">
            <h2 id="valuable-details-title">ITEM DETAILS</h2>
            <div className="valuable-field">
              <label htmlFor="valuable-item-name">
                ITEM NAME <span aria-hidden="true">*</span>
              </label>
              <input
                id="valuable-item-name"
                name="name"
                type="text"
                maxLength="80"
                pattern=".*\S.*"
                title="Enter at least one non-space character."
                placeholder="e.g. MacBook Pro 13"
                required
                value={formValues.name}
                onChange={updateForm}
              />
            </div>
            <div className="valuable-field-row">
              <div className="valuable-field">
                <label htmlFor="valuable-item-category">CATEGORY</label>
                <select
                  id="valuable-item-category"
                  name="category"
                  value={formValues.category}
                  onChange={updateForm}
                >
                  <option value="">Select category</option>
                  {['Electronics', 'Jewelry', 'Books', 'Clothing', 'Keys', 'ID Card', 'Bag', 'Sports', 'Other'].map(
                    (category) => (
                      <option key={category}>{category}</option>
                    ),
                  )}
                </select>
              </div>
              <div className="valuable-field">
                <label htmlFor="valuable-item-identifier">UNIQUE ID</label>
                <input
                  id="valuable-item-identifier"
                  name="identifier"
                  type="text"
                  maxLength="80"
                  placeholder="Serial / IMEI / Mark"
                  value={formValues.identifier}
                  onChange={updateForm}
                />
              </div>
            </div>
            <div className="valuable-field">
              <label htmlFor="valuable-item-description">DESCRIPTION</label>
              <textarea
                id="valuable-item-description"
                name="description"
                maxLength="500"
                placeholder="Add identifying details about your valuable item..."
                value={formValues.description}
                onChange={updateForm}
              />
            </div>
            <div className="valuable-field">
              <label htmlFor="valuable-item-photo">ITEM PHOTO (OPTIONAL)</label>
              <input
                className="valuable-file-input"
                id="valuable-item-photo"
                name="photo"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                ref={photoInputRef}
                onChange={(event) => choosePhoto(event.target.files?.[0])}
              />
              <button
                className={`valuable-upload-area${isDragging ? ' is-dragging' : ''}`}
                id="valuable-photo-trigger"
                type="button"
                aria-controls="valuable-item-photo"
                hidden={Boolean(photo)}
                onClick={() => photoInputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(event) => {
                  event.preventDefault()
                  setIsDragging(false)
                  choosePhoto(event.dataTransfer.files?.[0])
                }}
              >
                <span className="valuable-upload-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 16V4m0 0L8 8m4-4 4 4" />
                    <path d="M20 16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3" />
                  </svg>
                </span>
                <strong>Click or touch to upload photo</strong>
                <small>JPG, PNG, WebP up to 5MB</small>
              </button>
              <div className="valuable-photo-preview" hidden={!photo}>
                {photo && (
                  <>
                    <img src={photo.url} alt="Preview of the selected valuable item photo" />
                    <span>{photo.file.name}</span>
                  </>
                )}
                <button className="valuable-photo-remove" type="button" onClick={clearPhoto}>
                  Remove
                </button>
              </div>
            </div>
            <p className="valuable-form-status" role="status" aria-live="polite" hidden={!status}>
              {status}
            </p>
            <button
              className="valuable-submit-button"
              type="submit"
              disabled={isSubmitting || savedData.disableSubmit}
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
                <path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM15 13h2v2h-2zM19 13h2v2h-2zM13 17h2v2h-2zM17 17h4v4h-4z" />
              </svg>
              REGISTER &amp; GENERATE QR
            </button>
          </section>

          <section className="valuable-panel valuable-qr-panel" aria-labelledby="valuable-qr-title">
            <h2 id="valuable-qr-title" ref={qrTitleRef}>
              QR OUTPUT
            </h2>
            <div className="valuable-qr-stage" role="status" aria-live="polite">
              {!qrResult && (
                <p>Submit the form to generate your item QR code and download it.</p>
              )}
              {qrResult && (
                <img
                  src={qrResult.imageUrl}
                  alt={`QR code for ${qrResult.name}`}
                />
              )}
            </div>
            {qrResult && (
              <div className="valuable-qr-details">
                <p>{qrResult.name}</p>
                <span>Reference: {qrResult.reference}</span>
                <a
                  className="valuable-download-button"
                  href={qrResult.imageUrl}
                  download={`${qrResult.reference.toLowerCase()}-qr.gif`}
                >
                  Download QR
                </a>
              </div>
            )}
          </section>
        </form>

        <section className="valuable-panel valuable-registered-panel" aria-labelledby="valuable-registered-title">
          <h2 id="valuable-registered-title">MY REGISTERED VALUABLE ITEMS</h2>
          <p className="valuable-empty-state" role="status" hidden={items.length > 0}>
            No valuable items registered yet.
          </p>
          <div className="valuable-item-list" aria-live="polite">
            {items.map((item) => {
              const metadata = [item.category, item.identifier ? `ID: ${item.identifier}` : '']
                .filter(Boolean)
                .join(' · ')

              return (
                <article className="valuable-item-card" key={item.reference}>
                  {item.photoDataUrl && (
                    <img
                      className="valuable-item-thumbnail"
                      src={item.photoDataUrl}
                      alt={`Photo of ${item.name}`}
                    />
                  )}
                  <div className="valuable-item-copy">
                    <h3>{item.name}</h3>
                    <p>{metadata || 'No category or unique ID provided'}</p>
                    <small>{item.reference}</small>
                  </div>
                  <button
                    className="valuable-item-open-qr"
                    type="button"
                    onClick={() => showQr(item)}
                  >
                    View QR
                  </button>
                </article>
              )
            })}
          </div>
          <p className="valuable-storage-note">
            Items are saved in this browser. Account-wide syncing is not connected yet.
          </p>
        </section>
      </div>
    </main>
  )
}

export default ValuableItemsPage
