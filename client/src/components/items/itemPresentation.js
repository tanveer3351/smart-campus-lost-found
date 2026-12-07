function formatOccurrenceDate(value) {
  const [year, month, day] = String(value ?? '')
    .split('-')
    .map(Number)
  if (!year || !month || !day) {
    return 'Date unavailable'
  }
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatStatus(value) {
  return String(value ?? 'unknown')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatSubmissionDate(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Submission date unavailable'
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
}

export function toItemViewModel(item, index = 0, { isOwner = false } = {}) {
  const isFound = item.reportType === 'found'
  const statusKey = String(item.status ?? 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const description =
    isFound && !isOwner
      ? 'Description hidden for security'
      : item.description || 'No description provided.'

  return {
    id: item.id,
    title: item.title,
    description,
    detailDescription: isFound
      ? isOwner
        ? item.description || 'No description provided.'
        : 'The reporter has withheld identifying details so the rightful owner can verify the item.'
      : item.description || 'No description provided.',
    keywords: Array.isArray(item.keywords) ? item.keywords : [],
    location: item.location || 'Location unavailable',
    date: formatOccurrenceDate(item.occurrenceDate),
    category: item.category?.name || 'Uncategorized',
    condition: item.condition || 'Not specified',
    timeRange: item.timeRange || 'Not specified',
    color: item.color || 'Not specified',
    brand: item.brand || 'Not specified',
    status: formatStatus(item.status),
    moderationStatus: item.moderationStatus
      ? formatStatus(item.moderationStatus)
      : '',
    submissionDate: item.createdAt ? formatSubmissionDate(item.createdAt) : '',
    statusClass: `is-${statusKey}`,
    cardStatusClass: `${statusKey}-flag`,
    imageClass: `img-${(index % 3) + 1} item-api-image`,
    photoUrl: item.photoUrl || null,
    views: Number(item.views ?? 0),
  }
}
