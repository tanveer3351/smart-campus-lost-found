import { sendFailure, sendSuccess } from '../utils/apiResponse.js'
import {
  parseActivityQuery,
  parseAdminClaimQuery,
  parseAdminReportQuery,
  parseClaimReviewBody,
  parseReportModerationBody,
} from '../utils/claimsValidation.js'
import { isUuid } from '../utils/itemValidation.js'

const claimColumns =
  'id,item_id,claimant_id,details,status,review_note,reviewed_by,reviewed_at,created_at,updated_at'
const adminReportColumns =
  'id,owner_id,report_type,category_id,category_name,category_slug,title,description,keywords,location,occurrence_date,time_range,color,brand,item_condition,image_path,status,moderation_status,created_at,updated_at,view_count'
const activityItemColumns =
  'id,owner_id,report_type,category_name,title,location,status,moderation_status,image_path'

function serviceFailure(res) {
  return sendFailure(res, {
    statusCode: 503,
    message: 'The administration service is temporarily unavailable.',
  })
}

function rpcFailure(res, error, resourceName) {
  if (error?.code === '22023') {
    return sendFailure(res, {
      statusCode: 400,
      message: `The ${resourceName} decision is invalid.`,
    })
  }
  if (error?.code === 'P0002') {
    return sendFailure(res, {
      statusCode: 404,
      message: `${resourceName} not found.`,
    })
  }
  if (error?.code === '40001') {
    return sendFailure(res, {
      statusCode: 409,
      message: `The ${resourceName} changed or is no longer eligible for this action.`,
    })
  }
  if (error?.code === '42501') {
    return sendFailure(res, {
      statusCode: 403,
      message: 'Administrator access is required for this action.',
    })
  }
  return serviceFailure(res)
}

function serializeAdminItem(item) {
  if (!item) {
    return null
  }
  return {
    id: item.id,
    reportType: item.report_type,
    title: item.title,
    description: item.description,
    keywords: Array.isArray(item.keywords) ? item.keywords : [],
    category: {
      id: item.category_id,
      name: item.category_name ?? null,
      slug: item.category_slug ?? null,
    },
    location: item.location,
    occurrenceDate: item.occurrence_date,
    timeRange: item.time_range,
    color: item.color,
    brand: item.brand,
    condition: item.item_condition,
    status: item.status,
    moderationStatus: item.moderation_status,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    views: Number(item.view_count ?? 0),
  }
}

function serializeActivityItem(item, photoUrl) {
  return {
    id: item.id,
    reportType: item.report_type,
    title: item.title,
    category: item.category_name ?? null,
    location: item.location,
    status: item.status,
    moderationStatus: item.moderation_status,
    photoUrl,
  }
}

function activityDetailItemId(row) {
  const details =
    row.details && typeof row.details === 'object' && !Array.isArray(row.details)
      ? row.details
      : null
  return isUuid(details?.item_id) ? details.item_id : null
}

function activityItemId(row, claimsById) {
  if (row.target_type === 'item') {
    return row.target_id
  }
  if (row.target_type !== 'claim') {
    return null
  }
  return activityDetailItemId(row) ?? claimsById.get(row.target_id) ?? null
}

function serializeAdminClaim(row, item, claimantName, photoUrl = null) {
  return {
    id: row.id,
    details: row.details,
    status: row.status,
    reviewNote: row.review_note,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    claimantName: claimantName || 'Campus user',
    item: item ? { ...serializeAdminItem(item), photoUrl } : null,
  }
}

async function createAdminPhotoUrl(client, item) {
  if (!item?.image_path) {
    return { value: null }
  }
  const photoNamePattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i
  const currentPath = `reports/${item.id}/${item.image_path.split('/').pop()}`
  const legacyPrefix = `${item.owner_id}/reports/${item.id}/`
  const isCurrentPath =
    item.image_path.startsWith(`reports/${item.id}/`) &&
    photoNamePattern.test(item.image_path.slice(`reports/${item.id}/`.length))
  const isLegacyPath =
    item.image_path.startsWith(legacyPrefix) &&
    /^[A-Za-z0-9._-]{1,255}$/.test(item.image_path.slice(legacyPrefix.length)) &&
    !item.image_path.slice(legacyPrefix.length).includes('..')
  if (!isCurrentPath && !isLegacyPath) {
    return { error: true }
  }
  const path = isCurrentPath ? currentPath : item.image_path
  let result
  try {
    result = await client.storage.from('item-photos').createSignedUrl(path, 300)
  } catch {
    return { error: true }
  }
  if (result?.error) {
    return { error: true }
  }
  return { value: result?.data?.signedUrl ?? null }
}

async function selectProfiles(client, ids) {
  if (ids.length === 0) {
    return { data: [], error: null }
  }
  return client.from('profiles').select('id,full_name').in('id', ids)
}

async function listAdminClaims(req, res) {
  const parsedQuery = parseAdminClaimQuery(req.query)
  if (parsedQuery.error) {
    return sendFailure(res, {
      statusCode: 400,
      message: parsedQuery.error,
    })
  }
  const filters = parsedQuery.value
  const offset = (filters.page - 1) * filters.limit

  let query
  try {
    query = req.supabase
      .from('claims')
      .select(claimColumns, { count: 'exact' })
    if (filters.status) {
      query = query.eq('status', filters.status)
    }
    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + filters.limit - 1)
  } catch {
    return serviceFailure(res)
  }

  let result
  try {
    result = await query
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return serviceFailure(res)
  }

  const rows = Array.isArray(result?.data) ? result.data : []
  const itemIds = [...new Set(rows.map((row) => row.item_id))]
  const claimantIds = [...new Set(rows.map((row) => row.claimant_id))]
  const [itemResult, profileResult] = await Promise.all([
    itemIds.length
      ? req.supabase
          .from('owned_item_reports')
          .select(adminReportColumns)
          .in('id', itemIds)
      : Promise.resolve({ data: [], error: null }),
    selectProfiles(req.supabase, claimantIds),
  ]).catch(() => [null, null])
  if (itemResult?.error || profileResult?.error || !itemResult || !profileResult) {
    return serviceFailure(res)
  }

  const itemById = new Map(
    (itemResult.data || []).map((item) => [item.id, item]),
  )
  const profileById = new Map(
    (profileResult.data || []).map((profile) => [profile.id, profile.full_name]),
  )
  const photoEntries = await Promise.all(
    [...itemById.values()].map(async (item) => [
      item.id,
      await createAdminPhotoUrl(req.supabase, item),
    ]),
  )
  if (photoEntries.some(([, photo]) => photo.error)) {
    return serviceFailure(res)
  }
  const photoByItemId = new Map(
    photoEntries.map(([id, photo]) => [id, photo.value]),
  )
  const total = Number.isSafeInteger(result.count) ? result.count : 0

  return sendSuccess(res, {
    message: 'Claims awaiting administration were retrieved.',
    data: {
      claims: rows.map((row) =>
        serializeAdminClaim(
          row,
          itemById.get(row.item_id),
          profileById.get(row.claimant_id),
          photoByItemId.get(row.item_id) ?? null,
        ),
      ),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    },
  })
}

async function listAdminReports(req, res) {
  const parsedQuery = parseAdminReportQuery(req.query)
  if (parsedQuery.error) {
    return sendFailure(res, {
      statusCode: 400,
      message: parsedQuery.error,
    })
  }
  const filters = parsedQuery.value
  const offset = (filters.page - 1) * filters.limit

  let query
  try {
    query = req.supabase
      .from('owned_item_reports')
      .select(adminReportColumns, { count: 'exact' })
    if (filters.status) {
      query = query.eq('moderation_status', filters.status)
    }
    if (filters.type) {
      query = query.eq('report_type', filters.type)
    }
    if (filters.keyword) {
      const escapedKeyword = filters.keyword.replace(/[%_]/g, '\\$&')
      query = query.or(
        `title.ilike.%${escapedKeyword}%,location.ilike.%${escapedKeyword}%,category_name.ilike.%${escapedKeyword}%`,
      )
    }
    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + filters.limit - 1)
  } catch {
    return serviceFailure(res)
  }

  let result
  try {
    result = await query
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return serviceFailure(res)
  }

  const rows = Array.isArray(result.data) ? result.data : []
  const photoEntries = await Promise.all(
    rows.map(async (row) => [
      row.id,
      await createAdminPhotoUrl(req.supabase, row),
    ]),
  )
  if (photoEntries.some(([, photo]) => photo.error)) {
    return serviceFailure(res)
  }
  const photoByReportId = new Map(
    photoEntries.map(([id, photo]) => [id, photo.value]),
  )
  const total = Number.isSafeInteger(result.count) ? result.count : 0
  return sendSuccess(res, {
    message: 'Report moderation queue was retrieved.',
    data: {
      reports: rows.map((row) => ({
        id: row.id,
        reportType: row.report_type,
        title: row.title,
        category: row.category_name ?? null,
        location: row.location,
        photoUrl: photoByReportId.get(row.id) ?? null,
        status: row.status,
        moderationStatus: row.moderation_status,
        submittedAt: row.created_at,
      })),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    },
  })
}

async function getAdminReport(req, res) {
  const { itemId } = req.params
  if (!isUuid(itemId)) {
    return sendFailure(res, {
      statusCode: 400,
      message: 'The report ID is invalid.',
    })
  }
  let result
  try {
    result = await req.supabase
      .from('owned_item_reports')
      .select(adminReportColumns)
      .eq('id', itemId)
      .maybeSingle()
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return serviceFailure(res)
  }
  if (!result?.data) {
    return sendFailure(res, {
      statusCode: 404,
      message: 'Report not found.',
    })
  }

  let photoUrl = null
  const imagePath = result.data.image_path
  if (imagePath) {
    const safePathPrefix = `reports/${itemId}/`
    if (
      typeof imagePath !== 'string' ||
      !imagePath.startsWith(safePathPrefix) ||
      imagePath.includes('..') ||
      imagePath.includes('\\')
    ) {
      return serviceFailure(res)
    }
    let signedResult
    try {
      signedResult = await req.supabase.storage
        .from('item-photos')
        .createSignedUrl(imagePath, 300)
    } catch {
      return serviceFailure(res)
    }
    if (signedResult?.error) {
      return serviceFailure(res)
    }
    photoUrl = signedResult?.data?.signedUrl ?? null
  }

  return sendSuccess(res, {
    message: 'Report details were retrieved.',
    data: { item: { ...serializeAdminItem(result.data), photoUrl } },
  })
}

async function moderateAdminReport(req, res) {
  const { itemId } = req.params
  if (!isUuid(itemId)) {
    return sendFailure(res, {
      statusCode: 400,
      message: 'The report ID is invalid.',
    })
  }
  const parsedBody = parseReportModerationBody(req.body)
  if (parsedBody.error) {
    return sendFailure(res, {
      statusCode: 400,
      message: parsedBody.error,
    })
  }
  let result
  try {
    result = await req.supabase.rpc('moderate_item_report', {
      p_item_id: itemId,
      p_decision: parsedBody.value.decision,
      p_reason: parsedBody.value.reason,
    })
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return rpcFailure(res, result.error, 'report')
  }
  return sendSuccess(res, {
    message:
      parsedBody.value.decision === 'approve'
        ? 'The report was approved.'
        : 'The report was rejected and hidden from public listings.',
    data: result.data,
  })
}

async function reviewAdminClaim(req, res) {
  const { claimId } = req.params
  if (!isUuid(claimId)) {
    return sendFailure(res, {
      statusCode: 400,
      message: 'The claim ID is invalid.',
    })
  }
  const parsedBody = parseClaimReviewBody(req.body)
  if (parsedBody.error) {
    return sendFailure(res, {
      statusCode: 400,
      message: parsedBody.error,
    })
  }
  let result
  try {
    result = await req.supabase.rpc('review_item_claim', {
      p_claim_id: claimId,
      p_decision: parsedBody.value.decision,
      p_review_note: parsedBody.value.reviewNote,
    })
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return rpcFailure(res, result.error, 'claim')
  }
  return sendSuccess(res, {
    message: `Claim status updated to ${parsedBody.value.decision.replaceAll('_', ' ')}.`,
    data: result.data,
  })
}

async function completeAdminRecovery(req, res) {
  const { claimId } = req.params
  if (!isUuid(claimId)) {
    return sendFailure(res, {
      statusCode: 400,
      message: 'The claim ID is invalid.',
    })
  }
  let result
  try {
    result = await req.supabase.rpc('complete_item_recovery', {
      p_claim_id: claimId,
    })
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return rpcFailure(res, result.error, 'recovery')
  }
  return sendSuccess(res, {
    message: 'The item recovery was recorded as complete.',
    data: result.data,
  })
}

async function listAdminActivity(req, res) {
  const parsedQuery = parseActivityQuery(req.query)
  if (parsedQuery.error) {
    return sendFailure(res, {
      statusCode: 400,
      message: parsedQuery.error,
    })
  }
  const filters = parsedQuery.value
  const offset = (filters.page - 1) * filters.limit
  let query
  try {
    query = req.supabase
      .from('admin_activity_logs')
      .select(
        'id,actor_id,action,target_type,target_id,reason,details,created_at',
        { count: 'exact' },
      )
    if (filters.action) {
      query = query.eq('action', filters.action)
    }
    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + filters.limit - 1)
  } catch {
    return serviceFailure(res)
  }
  let result
  try {
    result = await query
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return serviceFailure(res)
  }
  const rows = Array.isArray(result.data) ? result.data : []
  const actorIds = [...new Set(rows.map((row) => row.actor_id).filter(Boolean))]
  const claimIds = [
    ...new Set(
      rows
        .filter((row) => {
          if (row.target_type !== 'claim' || !isUuid(row.target_id)) {
            return false
          }
          return !activityDetailItemId(row)
        })
        .map((row) => row.target_id),
    ),
  ]
  let profileResult
  let claimResult
  try {
    const relatedResults = await Promise.all([
      selectProfiles(req.supabase, actorIds),
      claimIds.length
        ? req.supabase.from('claims').select('id,item_id').in('id', claimIds)
        : Promise.resolve({ data: [], error: null }),
    ])
    profileResult = relatedResults[0]
    claimResult = relatedResults[1]
  } catch {
    return serviceFailure(res)
  }
  if (profileResult?.error || claimResult?.error) {
    return serviceFailure(res)
  }
  const profilesById = new Map(
    (profileResult.data || []).map((profile) => [profile.id, profile.full_name]),
  )
  const claimsById = new Map(
    (claimResult.data || []).map((claim) => [claim.id, claim.item_id]),
  )
  const activityItemIds = [
    ...new Set(
      rows
        .map((row) => activityItemId(row, claimsById))
        .filter(isUuid),
    ),
  ]
  let itemsResult = { data: [], error: null }
  if (activityItemIds.length) {
    try {
      itemsResult = await req.supabase
        .from('owned_item_reports')
        .select(activityItemColumns)
        .in('id', activityItemIds)
    } catch {
      return serviceFailure(res)
    }
  }
  if (itemsResult?.error) {
    return serviceFailure(res)
  }
  const itemsById = new Map(
    (itemsResult.data || []).map((item) => [item.id, item]),
  )
  const photoEntries = await Promise.all(
    [...itemsById.values()].map(async (item) => [
      item.id,
      await createAdminPhotoUrl(req.supabase, item),
    ]),
  )
  if (photoEntries.some(([, photo]) => photo.error)) {
    return serviceFailure(res)
  }
  const photosById = new Map(
    photoEntries.map(([id, photo]) => [id, photo.value]),
  )
  const total = Number.isSafeInteger(result.count) ? result.count : 0
  return sendSuccess(res, {
    message: 'Administration activity was retrieved.',
    data: {
      activities: rows.map((row) => {
        const itemId = activityItemId(row, claimsById)
        const item = itemsById.get(itemId)
        return {
          id: row.id,
          actorName: profilesById.get(row.actor_id) || 'Administrator',
          action: row.action,
          targetType: row.target_type,
          targetId: row.target_id,
          reason: row.reason,
          details: row.details,
          item: item
            ? serializeActivityItem(item, photosById.get(itemId) ?? null)
            : null,
          createdAt: row.created_at,
        }
      }),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    },
  })
}

export {
  completeAdminRecovery,
  getAdminReport,
  listAdminActivity,
  listAdminClaims,
  listAdminReports,
  moderateAdminReport,
  reviewAdminClaim,
}
