import { isUuid } from './itemValidation.js'

const claimStatuses = new Set([
  'pending',
  'under_review',
  'needs_information',
  'approved',
  'rejected',
])
const moderationStatuses = new Set([
  'pending',
  'approved',
  'flagged',
  'in_review',
  'hidden',
])
const reportTypes = new Set(['lost', 'found'])
const activityActions = new Set([
  'flagged_for_review',
  'hidden_from_public',
  'restored_to_public',
  'claim_status_changed',
  'category_created',
  'category_updated',
  'category_deactivated',
  'report_approved',
  'report_rejected',
  'recovery_completed',
])
const controlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/

function readPage(value, field, fallback, maximum) {
  if (value === undefined) {
    return { value: fallback }
  }
  if (
    typeof value !== 'string' ||
    !/^[1-9]\d*$/.test(value) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) > maximum
  ) {
    return { error: `${field} must be an integer within the supported range.` }
  }
  return { value: Number(value) }
}

function readNote(value, field, maximum, { required = false } = {}) {
  if (value === undefined || value === null) {
    return required
      ? { error: `${field} is required.` }
      : { value: null }
  }
  if (typeof value !== 'string') {
    return { error: `${field} must be a string.` }
  }
  const normalized = value.trim()
  if (normalized.length > maximum || controlCharacters.test(normalized)) {
    return { error: `${field} is invalid.` }
  }
  if (required && !normalized) {
    return { error: `${field} is required.` }
  }
  return { value: normalized || null }
}

function readQueryObject(query, allowedKeys) {
  return (
    query &&
    typeof query === 'object' &&
    !Array.isArray(query) &&
    Object.keys(query).every((key) => allowedKeys.has(key))
  )
}

export function parseClaimBody(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((key) => !['itemId', 'details'].includes(key))
  ) {
    return { error: 'The claim request is invalid.' }
  }
  if (!isUuid(body.itemId)) {
    return { error: 'The item ID is invalid.' }
  }
  const details = readNote(body.details, 'details', 3000, { required: true })
  if (details.error) {
    return details
  }
  return { value: { itemId: body.itemId, details: details.value } }
}

export function parseClaimResponseBody(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((key) => key !== 'details')
  ) {
    return { error: 'The claim response is invalid.' }
  }
  const details = readNote(body.details, 'details', 3000, { required: true })
  return details.error ? details : { value: { details: details.value } }
}

export function parseClaimListQuery(query) {
  if (!readQueryObject(query, new Set(['page', 'limit', 'status']))) {
    return { error: 'The claim filters are invalid.' }
  }
  const page = readPage(query.page, 'page', 1, 1_000_000)
  const limit = readPage(query.limit, 'limit', 12, 100)
  if (page.error || limit.error) {
    return { error: page.error || limit.error }
  }
  if (query.status !== undefined && !claimStatuses.has(query.status)) {
    return { error: 'The claim status filter is invalid.' }
  }
  return {
    value: { page: page.value, limit: limit.value, status: query.status || '' },
  }
}

export function parseAdminReportQuery(query) {
  if (
    !readQueryObject(
      query,
      new Set(['page', 'limit', 'status', 'type', 'keyword']),
    )
  ) {
    return { error: 'The report filters are invalid.' }
  }
  const page = readPage(query.page, 'page', 1, 1_000_000)
  const limit = readPage(query.limit, 'limit', 12, 100)
  if (page.error || limit.error) {
    return { error: page.error || limit.error }
  }
  if (query.status !== undefined && !moderationStatuses.has(query.status)) {
    return { error: 'The moderation status filter is invalid.' }
  }
  if (query.type !== undefined && !reportTypes.has(query.type)) {
    return { error: 'The report type filter is invalid.' }
  }
  let keyword = ''
  if (query.keyword !== undefined) {
    if (
      typeof query.keyword !== 'string' ||
      query.keyword.length > 100 ||
      !/^[A-Za-z0-9\s-]*$/.test(query.keyword)
    ) {
      return { error: 'The report search filter is invalid.' }
    }
    keyword = query.keyword.trim().replace(/\s+/g, ' ')
  }
  return {
    value: {
      page: page.value,
      limit: limit.value,
      status: query.status || '',
      type: query.type || '',
      keyword,
    },
  }
}

export function parseAdminClaimQuery(query) {
  return parseClaimListQuery(query)
}

export function parseActivityQuery(query) {
  if (!readQueryObject(query, new Set(['page', 'limit', 'action']))) {
    return { error: 'The activity filters are invalid.' }
  }
  const page = readPage(query.page, 'page', 1, 1_000_000)
  const limit = readPage(query.limit, 'limit', 25, 100)
  if (page.error || limit.error) {
    return { error: page.error || limit.error }
  }
  if (query.action !== undefined && !activityActions.has(query.action)) {
    return { error: 'The activity action filter is invalid.' }
  }
  return {
    value: { page: page.value, limit: limit.value, action: query.action || '' },
  }
}

export function parseClaimReviewBody(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some(
      (key) => !['decision', 'reviewNote'].includes(key),
    )
  ) {
    return { error: 'The claim review request is invalid.' }
  }
  const decision = body.decision
  if (
    !['under_review', 'needs_information', 'approved', 'rejected'].includes(
      decision,
    )
  ) {
    return { error: 'The claim decision is invalid.' }
  }
  const reviewNote = readNote(body.reviewNote, 'reviewNote', 1000, {
    required: decision === 'needs_information' || decision === 'rejected',
  })
  if (reviewNote.error) {
    return reviewNote
  }
  return { value: { decision, reviewNote: reviewNote.value } }
}

export function parseReportModerationBody(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((key) => !['decision', 'reason'].includes(key))
  ) {
    return { error: 'The moderation request is invalid.' }
  }
  const decision = body.decision
  if (!['approve', 'reject'].includes(decision)) {
    return { error: 'The moderation decision is invalid.' }
  }
  const reason = readNote(body.reason, 'reason', 1000, {
    required: decision === 'reject',
  })
  if (reason.error) {
    return reason
  }
  return { value: { decision, reason: reason.value } }
}
