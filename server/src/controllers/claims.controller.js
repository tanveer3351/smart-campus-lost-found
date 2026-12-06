import { sendFailure, sendSuccess } from '../utils/apiResponse.js'
import {
  parseClaimBody,
  parseClaimListQuery,
  parseClaimResponseBody,
} from '../utils/claimsValidation.js'
import { isUuid } from '../utils/itemValidation.js'

const claimColumns = [
  'id',
  'item_id',
  'claimant_id',
  'details',
  'status',
  'review_note',
  'reviewed_at',
  'created_at',
  'updated_at',
].join(',')

const publicItemColumns = [
  'id',
  'report_type',
  'category_id',
  'category_name',
  'category_slug',
  'title',
  'location',
  'occurrence_date',
  'status',
].join(',')

function databaseFailure(res) {
  return sendFailure(res, {
    statusCode: 503,
    message: 'The claims service is temporarily unavailable.',
  })
}

function claimRpcFailure(res, error) {
  if (error?.code === '22023') {
    return sendFailure(res, {
      statusCode: 400,
      message: 'The claim information is invalid.',
    })
  }
  if (error?.code === '23505') {
    return sendFailure(res, {
      statusCode: 409,
      message: 'You already have an active claim for this item.',
    })
  }
  if (error?.code === '42501') {
    return sendFailure(res, {
      statusCode: 409,
      message: 'This found-item report is not available for claims.',
    })
  }
  if (error?.code === 'P0002') {
    return sendFailure(res, {
      statusCode: 404,
      message: 'Claim not found.',
    })
  }
  if (error?.code === '40001') {
    return sendFailure(res, {
      statusCode: 409,
      message: 'The claim changed while you were responding. Reload and try again.',
    })
  }
  return databaseFailure(res)
}

function serializeClaim(row, item = null) {
  return {
    id: row.id,
    details: row.details,
    status: row.status,
    reviewNote: row.review_note,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    item: item
      ? {
          id: item.id,
          reportType: item.report_type,
          title: item.title,
          category: {
            id: item.category_id,
            name: item.category_name ?? null,
            slug: item.category_slug ?? null,
          },
          location: item.location,
          occurrenceDate: item.occurrence_date,
          status: item.status,
        }
      : null,
  }
}

export function createClaimsController() {
  async function createClaim(req, res) {
    const parsedBody = parseClaimBody(req.body)
    if (parsedBody.error) {
      return sendFailure(res, {
        statusCode: 400,
        message: parsedBody.error,
      })
    }

    let result
    try {
      result = await req.supabase.rpc('submit_item_claim', {
        p_item_id: parsedBody.value.itemId,
        p_details: parsedBody.value.details,
      })
    } catch {
      return databaseFailure(res)
    }
    if (result?.error) {
      return claimRpcFailure(res, result.error)
    }
    if (!result?.data?.claim?.id) {
      return databaseFailure(res)
    }

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Your claim has been submitted for review.',
      data: result.data,
    })
  }

  async function listMyClaims(req, res) {
    const parsedQuery = parseClaimListQuery(req.query)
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
        .eq('claimant_id', req.user.id)
      if (filters.status) {
        query = query.eq('status', filters.status)
      }
      query = query
        .order('created_at', { ascending: false })
        .range(offset, offset + filters.limit - 1)
    } catch {
      return databaseFailure(res)
    }

    let result
    try {
      result = await query
    } catch {
      return databaseFailure(res)
    }
    if (result?.error) {
      return databaseFailure(res)
    }

    const rows = Array.isArray(result?.data) ? result.data : []
    const total = Number.isSafeInteger(result?.count) ? result.count : 0
    const itemIds = [...new Set(rows.map((row) => row.item_id))]
    let itemRows = []
    if (itemIds.length > 0) {
      let itemResult
      try {
        itemResult = await req.supabase
          .from('public_item_reports')
          .select(publicItemColumns)
          .in('id', itemIds)
      } catch {
        return databaseFailure(res)
      }
      if (itemResult?.error) {
        return databaseFailure(res)
      }
      itemRows = Array.isArray(itemResult?.data) ? itemResult.data : []
    }
    const itemById = new Map(itemRows.map((item) => [item.id, item]))

    return sendSuccess(res, {
      message: 'Your claims were retrieved.',
      data: {
        claims: rows.map((row) =>
          serializeClaim(row, itemById.get(row.item_id) ?? null),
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

  async function respondToClaimRequest(req, res) {
    const { claimId } = req.params
    if (!isUuid(claimId)) {
      return sendFailure(res, {
        statusCode: 400,
        message: 'The claim ID is invalid.',
      })
    }
    const parsedBody = parseClaimResponseBody(req.body)
    if (parsedBody.error) {
      return sendFailure(res, {
        statusCode: 400,
        message: parsedBody.error,
      })
    }

    let result
    try {
      result = await req.supabase.rpc('respond_to_claim_request', {
        p_claim_id: claimId,
        p_details: parsedBody.value.details,
      })
    } catch {
      return databaseFailure(res)
    }
    if (result?.error) {
      return claimRpcFailure(res, result.error)
    }

    return sendSuccess(res, {
      message: 'Your additional claim information was submitted.',
      data: result.data,
    })
  }

  async function withdrawClaim(req, res) {
    const { claimId } = req.params
    if (!isUuid(claimId)) {
      return sendFailure(res, {
        statusCode: 400,
        message: 'The claim ID is invalid.',
      })
    }

    let result
    try {
      result = await req.supabase
        .from('claims')
        .delete()
        .eq('id', claimId)
        .eq('claimant_id', req.user.id)
        .in('status', ['pending', 'needs_information'])
        .select('id')
        .maybeSingle()
    } catch {
      return databaseFailure(res)
    }
    if (result?.error) {
      return databaseFailure(res)
    }
    if (!result?.data?.id) {
      return sendFailure(res, {
        statusCode: 404,
        message: 'A withdrawable claim was not found.',
      })
    }

    return sendSuccess(res, {
      message: 'Your claim was withdrawn.',
      data: { claimId },
    })
  }

  return {
    createClaim,
    listMyClaims,
    respondToClaimRequest,
    withdrawClaim,
  }
}
