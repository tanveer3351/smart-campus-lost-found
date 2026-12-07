import multer from 'multer'
import { sendFailure } from '../utils/apiResponse.js'

const maximumPhotoSize = 5 * 1024 * 1024
const supportedPhotos = new Map([
  ['image/jpeg', new Set(['.jpg', '.jpeg'])],
  ['image/png', new Set(['.png'])],
  ['image/webp', new Set(['.webp'])],
])

function hasExpectedSignature(buffer, mimeType) {
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
    )
  }
  return (
    mimeType === 'image/webp' &&
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  )
}

function isValidPhoto(file) {
  const allowedExtensions = supportedPhotos.get(file.mimetype)
  if (!allowedExtensions) {
    return false
  }

  const extension = file.originalname
    .slice(file.originalname.lastIndexOf('.'))
    .toLowerCase()

  return (
    allowedExtensions.has(extension) &&
    file.size > 0 &&
    file.size <= maximumPhotoSize &&
    hasExpectedSignature(file.buffer, file.mimetype)
  )
}

export function createItemPhotoUploadMiddleware({ required = false } = {}) {
  const parsePhoto = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maximumPhotoSize,
      files: 1,
      fields: 20,
      fieldSize: 10_000,
      fieldNameSize: 100,
    },
  }).single('photo')

  return function itemPhotoUpload(req, res, next) {
    parsePhoto(req, res, (error) => {
      if (error instanceof multer.MulterError) {
        return sendFailure(res, {
          statusCode: error.code === 'LIMIT_FILE_SIZE' ? 413 : 400,
          message:
            error.code === 'LIMIT_FILE_SIZE'
              ? 'The selected image must be 5MB or smaller.'
              : 'The photo upload is invalid.',
        })
      }

      if (error) {
        return sendFailure(res, {
          statusCode: 400,
          message: 'The photo upload is invalid.',
        })
      }

      if (req.file && !isValidPhoto(req.file)) {
        return sendFailure(res, {
          statusCode: 400,
          message: 'Choose a valid JPG, PNG, or WebP image.',
        })
      }

      if (required && !req.file) {
        return sendFailure(res, {
          statusCode: 400,
          message: 'Choose a photo to upload.',
        })
      }

      return next()
    })
  }
}
