const actionLabels = {
  claim_status_changed: 'Claim updated',
  report_approved: 'Report approved',
  report_rejected: 'Report rejected',
  recovery_completed: 'Item recovery completed',
  category_created: 'Category created',
  category_updated: 'Category updated',
  category_deactivated: 'Category deactivated',
  flagged_for_review: 'Flagged for review',
  hidden_from_public: 'Item hidden from public',
  restored_to_public: 'Item restored to public',
}

const statusLabels = {
  approved: 'Approved',
  claimed: 'Claimed',
  completed: 'Completed',
  flagged: 'Flagged for review',
  hidden: 'Hidden from public',
  needs_information: 'More information needed',
  pending: 'Pending review',
  rejected: 'Rejected',
  resolved: 'Resolved',
  under_review: 'Under review',
  unclaimed: 'Unclaimed',
}

function formatUnknownValue(value) {
  return String(value || 'Unknown')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatActivityAction(action, details) {
  const key = String(action || '').toLowerCase()
  if (
    key === 'category_updated'
    && details?.previous_active === false
    && details?.is_active === true
  ) {
    return 'Category activated'
  }
  return actionLabels[key] || formatUnknownValue(key)
}

function getActivityCategorySummary(details, action) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    return null
  }

  const name = [details.name, details.previous_name].find(
    (value) => typeof value === 'string' && value.trim(),
  )
  const actionKey = String(action || '').toLowerCase()
  const isActive = typeof details.is_active === 'boolean'
    ? details.is_active
    : actionKey === 'category_created'
      ? true
      : actionKey === 'category_deactivated'
        ? false
        : null

  if (!name && isActive === null) {
    return null
  }

  return {
    name: name ? name.trim() : 'Category name unavailable',
    isActive,
  }
}

function formatActivityStatus(status) {
  const key = String(status || '').toLowerCase()
  return statusLabels[key] || formatUnknownValue(key)
}

function getActivityStatusTone(status) {
  const key = String(status || '').toLowerCase()
  if (['approve', 'approved', 'claimed', 'completed', 'resolved'].includes(key)) {
    return 'positive'
  }
  if (['reject', 'rejected', 'hidden', 'deactivated'].includes(key)) {
    return 'negative'
  }
  if (['flagged', 'needs_information', 'pending', 'under_review'].includes(key)) {
    return 'attention'
  }
  return 'neutral'
}

function getActivityDetailRows(details) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    return []
  }

  const rows = []
  if (typeof details.decision === 'string') {
    const decision = details.decision.toLowerCase()
    const value =
      decision === 'approve' || decision === 'approved'
        ? 'Approved'
        : decision === 'reject' || decision === 'rejected'
          ? 'Rejected'
          : formatUnknownValue(decision)
    rows.push({ label: 'Decision', value, tone: getActivityStatusTone(decision) })
  }

  const fromModeration = details.from_moderation_status
  const toModeration = details.to_moderation_status
  const fromStatus = details.from_status
  const toStatus = details.to_status
  const from = fromModeration ?? fromStatus
  const to = toModeration ?? toStatus
  if (typeof from === 'string' || typeof to === 'string') {
    rows.push({
      label: fromModeration !== undefined || toModeration !== undefined
        ? 'Report status'
        : 'Item status',
      from: typeof from === 'string' ? from : null,
      to: typeof to === 'string' ? to : null,
    })
  }

  if (details.automatic === true || details.automatically_rejected === true) {
    rows.push({ label: 'Processing', value: 'Automatic', tone: 'neutral' })
  }

  if (Number.isSafeInteger(details.rejected_competing_claims) && details.rejected_competing_claims > 0) {
    rows.push({
      label: 'Other claims declined',
      value: String(details.rejected_competing_claims),
      tone: 'attention',
    })
  }

  return rows
}

export {
  formatActivityAction,
  formatActivityStatus,
  getActivityCategorySummary,
  getActivityDetailRows,
  getActivityStatusTone,
}
