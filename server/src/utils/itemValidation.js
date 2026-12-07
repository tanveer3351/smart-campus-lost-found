const allowedQueryParameters = new Set([
  'page',
  'limit',
  'type',
  'keyword',
  'category',
  'location',
])

const allowedReportUpdateFields = new Set([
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
])

const allowedReportFields = new Set([
  'reportType',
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
  'uniqueIdentifier',
  'contactPreference',
  'relatedLostReportId',
])

const itemTypes = new Set(['lost', 'found'])
const itemConditions = new Set(['good', 'excellent', 'fair', 'poor'])
const contactPreferences = new Set(['platform', 'email', 'phone'])
const categoryNamePattern = /^[A-Za-z0-9][A-Za-z0-9 &'-]*$/
const unsupportedControlCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function readSingleString(value, field, maximumLength, pattern) {
  if (typeof value !== 'string') {
    return { error: `${field} must be a string.` }
  }

  const normalized = value.trim()
  if (normalized.length > maximumLength) {
    return { error: `${field} is too long.` }
  }
  if (unsupportedControlCharacters.test(normalized)) {
    return { error: `${field} contains unsupported characters.` }
  }
  if (pattern && normalized && !pattern.test(normalized)) {
    return { error: `${field} contains unsupported characters.` }
  }

  return { value: normalized }
}

function readRequiredText(body, field, maximumLength) {
  const result = readSingleString(body[field], field, maximumLength)
  if (result.error) {
    return result
  }
  if (!result.value) {
    return { error: `${field} is required.` }
  }
  return result
}

function readOptionalText(body, field, maximumLength) {
  if (body[field] === undefined || body[field] === null) {
    return { value: null }
  }

  const result = readSingleString(body[field], field, maximumLength)
  if (result.error) {
    return result
  }
  return { value: result.value || null }
}

function readKeywords(value) {
  if (value === undefined || value === null || value === '') {
    return { value: [] }
  }
  if (
    typeof value !== 'string' ||
    value.length > 1000 ||
    /[\u0000-\u001F\u007F]/.test(value)
  ) {
    return { error: 'keywords must be a string of 1000 characters or fewer.' }
  }

  const keywords = value
    .split(',')
    .map((keyword) => keyword.trim())
    .filter(Boolean)

  if (
    keywords.length > 20 ||
    keywords.some((keyword) => keyword.length > 80)
  ) {
    return { error: 'keywords contain too many or overly long entries.' }
  }

  return {
    value: [...new Map(keywords.map((keyword) => [keyword.toLowerCase(), keyword])).values()],
  }
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  if (Number(value.slice(0, 4)) < 1) {
    return false
  }
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function readPageNumber(value, field, fallback, maximum) {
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

function readFilter(value, field, maximumLength, pattern) {
  if (value === undefined) {
    return { value: '' }
  }
  if (typeof value !== 'string') {
    return { error: `${field} must be a single string.` }
  }
  return readSingleString(value, field, maximumLength, pattern)
}

export function isUuid(value) {
  return typeof value === 'string' && uuidPattern.test(value)
}

export function parseItemListQuery(query) {
  if (
    !query ||
    typeof query !== 'object' ||
    Object.keys(query).some((key) => !allowedQueryParameters.has(key))
  ) {
    return { error: 'The item filters are invalid.' }
  }

  const page = readPageNumber(query.page, 'page', 1, 1_000_000)
  const limit = readPageNumber(query.limit, 'limit', 12, 100)
  if (page.error || limit.error) {
    return { error: page.error || limit.error }
  }

  let type = ''
  if (query.type !== undefined) {
    if (typeof query.type !== 'string' || !itemTypes.has(query.type)) {
      return { error: 'type must be lost or found.' }
    }
    type = query.type
  }

  const keyword = readFilter(
    query.keyword,
    'keyword',
    100,
    /^[A-Za-z0-9\s-]+$/,
  )
  const category = readFilter(
    query.category,
    'category',
    40,
    categoryNamePattern,
  )
  const location = readFilter(
    query.location,
    'location',
    160,
    /^[A-Za-z0-9\s,.'#/-]+$/,
  )
  if (keyword.error || category.error || location.error) {
    return {
      error: keyword.error || category.error || location.error,
    }
  }

  return {
    value: {
      page: page.value,
      limit: limit.value,
      type,
      keyword: keyword.value.replace(/\s+/g, ' '),
      category: category.value,
      location: location.value.replace(/\s+/g, ' '),
    },
  }
}

export function parseItemReportBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'The item report must be a JSON object.' }
  }
  if (Object.keys(body).some((field) => !allowedReportFields.has(field))) {
    return { error: 'The item report contains unsupported fields.' }
  }

  const reportType =
    typeof body.reportType === 'string' ? body.reportType.trim() : ''
  if (!itemTypes.has(reportType)) {
    return { error: 'reportType must be lost or found.' }
  }

  const title = readRequiredText(body, 'title', 160)
  const category = readRequiredText(body, 'category', 40)
  const description = readRequiredText(body, 'description', 5000)
  const location = readRequiredText(body, 'location', 160)
  const occurrenceDate = readRequiredText(body, 'occurrenceDate', 10)
  const timeRange = readOptionalText(body, 'timeRange', 120)
  const color = readOptionalText(body, 'color', 80)
  const brand = readOptionalText(body, 'brand', 80)
  const uniqueIdentifier = readOptionalText(body, 'uniqueIdentifier', 120)
  const relatedLostReportId = readOptionalText(
    body,
    'relatedLostReportId',
    36,
    uuidPattern,
  )
  const keywords = readKeywords(body.keywords)
  const supplied = [
    title,
    category,
    description,
    location,
    occurrenceDate,
    timeRange,
    color,
    brand,
    uniqueIdentifier,
    relatedLostReportId,
    keywords,
  ]
  const error = supplied.find((result) => result.error)?.error
  if (error) {
    return { error }
  }
  if (!isValidDate(occurrenceDate.value)) {
    return { error: 'occurrenceDate must be a valid YYYY-MM-DD date.' }
  }
  if (category.value && !categoryNamePattern.test(category.value)) {
    return { error: 'category contains unsupported characters.' }
  }
  if (relatedLostReportId.value && reportType !== 'found') {
    return { error: 'relatedLostReportId is only supported for found reports.' }
  }

  let condition = null
  if (body.condition !== undefined && body.condition !== null && body.condition !== '') {
    if (reportType !== 'found' || typeof body.condition !== 'string') {
      return { error: 'condition is only supported for found reports.' }
    }
    condition = body.condition.trim().toLowerCase()
    if (!itemConditions.has(condition)) {
      return { error: 'condition is invalid.' }
    }
  }

  let contactPreference = 'platform'
  if (body.contactPreference !== undefined) {
    if (
      typeof body.contactPreference !== 'string' ||
      !contactPreferences.has(body.contactPreference)
    ) {
      return { error: 'contactPreference is invalid.' }
    }
    contactPreference = body.contactPreference
  }

  return {
    value: {
      reportType,
      title: title.value,
      category: category.value,
      description: description.value,
      keywords: keywords.value,
      location: location.value,
      occurrenceDate: occurrenceDate.value,
      timeRange: timeRange.value,
      color: color.value,
      brand: brand.value,
      condition,
      uniqueIdentifier: uniqueIdentifier.value,
      contactPreference,
      relatedLostReportId: relatedLostReportId.value,
    },
  }
}

export function parseItemReportUpdateBody(body, reportType) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'The item report must be a JSON object.' }
  }
  const fields = Object.keys(body)
  if (
    fields.length === 0 ||
    fields.some((field) => !allowedReportUpdateFields.has(field))
  ) {
    return { error: 'The item report contains unsupported or missing fields.' }
  }

  const value = {}
  const requiredTextFields = [
    ['title', 160],
    ['category', 40],
    ['description', 5000],
    ['location', 160],
    ['occurrenceDate', 10],
  ]
  for (const [field, maximumLength] of requiredTextFields) {
    if (!Object.hasOwn(body, field)) {
      continue
    }
    const result = readRequiredText(body, field, maximumLength)
    if (result.error) {
      return result
    }
    value[field] = result.value
  }

  if (
    Object.hasOwn(value, 'category') &&
    !categoryNamePattern.test(value.category)
  ) {
    return { error: 'category contains unsupported characters.' }
  }
  if (
    Object.hasOwn(value, 'occurrenceDate') &&
    !isValidDate(value.occurrenceDate)
  ) {
    return { error: 'occurrenceDate must be a valid YYYY-MM-DD date.' }
  }

  const optionalTextFields = [
    ['timeRange', 120],
    ['color', 80],
    ['brand', 80],
  ]
  for (const [field, maximumLength] of optionalTextFields) {
    if (!Object.hasOwn(body, field)) {
      continue
    }
    const result = readOptionalText(body, field, maximumLength)
    if (result.error) {
      return result
    }
    value[field] = result.value
  }

  if (Object.hasOwn(body, 'keywords')) {
    const result = readKeywords(body.keywords)
    if (result.error) {
      return result
    }
    value.keywords = result.value
  }

  if (Object.hasOwn(body, 'condition')) {
    if (reportType !== 'found') {
      return { error: 'condition is only supported for found reports.' }
    }
    if (body.condition === null) {
      value.condition = null
    } else if (typeof body.condition !== 'string') {
      return { error: 'condition is invalid.' }
    } else {
      const condition = body.condition.trim().toLowerCase()
      if (condition && !itemConditions.has(condition)) {
        return { error: 'condition is invalid.' }
      }
      value.condition = condition || null
    }
  }

  return { value }
}
