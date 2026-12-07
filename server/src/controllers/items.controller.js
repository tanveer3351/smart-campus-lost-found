import { randomUUID } from 'node:crypto'
import { sendFailure, sendSuccess } from '../utils/apiResponse.js'
import {
  isUuid,
  parseItemListQuery,
  parseItemReportBody,
  parseItemReportUpdateBody,
} from '../utils/itemValidation.js'

const photoBucket = 'item-photos'
const signedPhotoLifetimeSeconds = 300
const photoExtensions = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
])

const publicItemColumns = [
  'id',
  'report_type',
  'category_id',
  'category_name',
  'category_slug',
  'title',
  'description',
  'keywords',
  'location',
  'occurrence_date',
  'time_range',
  'color',
  'brand',
  'item_condition',
  'status',
  'created_at',
  'view_count',
].join(',')

const createdItemColumns = [
  'id',
  'report_type',
  'category_id',
  'title',
  'location',
  'occurrence_date',
  'item_condition',
  'status',
  'created_at',
].join(',')

const managedItemColumns = [
  'id',
  'report_type',
  'category_id',
  'category_name',
  'category_slug',
  'title',
  'description',
  'keywords',
  'location',
  'occurrence_date',
  'time_range',
  'color',
  'brand',
  'item_condition',
  'image_path',
  'status',
  'moderation_status',
  'created_at',
  'updated_at',
  'view_count',
].join(',')

function databaseErrorResponse(res, error) {
  if (error?.code === '42501') {
    return sendFailure(res, {
      statusCode: 403,
      message: 'You are not authorized to access this item report.',
    })
  }
  if (error?.code === '40001') {
    return sendFailure(res, {
      statusCode: 409,
      message: 'This report changed while the photo was being updated. Reload and try again.',
    })
  }
  return sendFailure(res, {
    statusCode: 503,
    message: 'The item service is temporarily unavailable.',
  })
}

function reportViewReadErrorResponse(res, error) {
  console.error('Report view read failed', {
    code: error?.code,
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
  })
  if (error?.code === '42501') {
    return sendFailure(res, {
      statusCode: 503,
      message: 'Item reports are temporarily unavailable. Please try again later.',
    })
  }
  return databaseErrorResponse(res, error)
}

function serializePublicItem(row, category = row.category, photoUrl = null) {
  const categoryRow = Array.isArray(category) ? category[0] : category
  const isFound = row.report_type === 'found'

  return {
    id: row.id,
    reportType: row.report_type,
    title: row.title,
    description: isFound ? null : row.description,
    keywords: isFound ? [] : row.keywords ?? [],
    category: {
      id: row.category_id,
      name: categoryRow?.name ?? row.category_name ?? null,
      slug: categoryRow?.slug ?? row.category_slug ?? null,
    },
    location: row.location,
    occurrenceDate: row.occurrence_date,
    timeRange: isFound ? null : row.time_range,
    color: isFound ? null : row.color,
    brand: isFound ? null : row.brand,
    condition: row.item_condition,
    status: row.status,
    createdAt: row.created_at,
    views: Number(row.view_count ?? 0),
    photoUrl,
  }
}

function serializeManagedItem(row, photoUrl = null) {
  return {
    id: row.id,
    reportType: row.report_type,
    title: row.title,
    description: row.description,
    keywords: row.keywords ?? [],
    category: {
      id: row.category_id,
      name: row.category_name ?? null,
      slug: row.category_slug ?? null,
    },
    location: row.location,
    occurrenceDate: row.occurrence_date,
    timeRange: row.time_range,
    color: row.color,
    brand: row.brand,
    condition: row.item_condition,
    status: row.status,
    moderationStatus: row.moderation_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    views: Number(row.view_count ?? 0),
    photoUrl,
  }
}

function photoPathPattern(itemId) {
  return new RegExp(
    `^reports/${itemId}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)$`,
    'i',
  )
}

function isReportPhotoPath(path, itemId) {
  if (typeof path !== 'string') {
    return false
  }
  return (
    photoPathPattern(itemId).test(path) ||
    new RegExp(`^[0-9a-f-]{36}/reports/${itemId}/[^/]{1,255}$`, 'i').test(path)
  )
}

async function findPhotoPath(client, itemId) {
  let result
  try {
    result = await client.storage
      .from(photoBucket)
      .list(`reports/${itemId}`, {
        limit: 50,
        sortBy: { column: 'created_at', order: 'desc' },
      })
  } catch {
    return { error: true }
  }

  if (result?.error) {
    return { error: true }
  }

  const photo = Array.isArray(result?.data)
    ? result.data.find(
        (entry) =>
          typeof entry?.name === 'string' &&
          photoPathPattern(itemId).test(`reports/${itemId}/${entry.name}`),
      )
    : null
  return {
    path: photo ? `reports/${itemId}/${photo.name}` : null,
  }
}

async function createSignedPhotoUrl(client, path) {
  let result
  try {
    result = await client.storage
      .from(photoBucket)
      .createSignedUrl(path, signedPhotoLifetimeSeconds)
  } catch {
    return { error: true }
  }

  if (result?.error || typeof result?.data?.signedUrl !== 'string') {
    return { error: true }
  }
  return { url: result.data.signedUrl }
}

export async function getVisiblePhotoUrl(client, itemId) {
  const photo = await findPhotoPath(client, itemId)
  if (photo.error || !photo.path) {
    return photo
  }
  return createSignedPhotoUrl(client, photo.path)
}

async function removePhotoFile(client, path) {
  if (!path) {
    return true
  }

  try {
    const result = await client.storage.from(photoBucket).remove([path])
    return !result?.error
  } catch {
    return false
  }
}

async function uploadItemPhoto(client, itemId, file, expectedPath = null) {
  const extension = photoExtensions.get(file.mimetype)
  if (!extension) {
    return { error: true, path: null, stage: 'upload' }
  }

  const path = `reports/${itemId}/${randomUUID()}.${extension}`
  let uploadResult
  try {
    uploadResult = await client.storage.from(photoBucket).upload(path, file.buffer, {
      cacheControl: '60',
      contentType: file.mimetype,
      upsert: false,
    })
  } catch {
    return { error: true, path, stage: 'upload' }
  }
  if (uploadResult?.error) {
    return { error: true, path, stage: 'upload' }
  }

  let updateResult
  try {
    updateResult = await client.rpc('set_item_photo_path', {
      p_item_id: itemId,
      p_image_path: path,
      p_expected_image_path: expectedPath,
    })
  } catch {
    return { error: true, path, stage: 'link' }
  }
  if (updateResult?.error) {
    return {
      error: true,
      errorCode: updateResult.error.code,
      path,
      stage: 'link',
    }
  }

  return { path }
}

async function findManageableItem(client, itemId) {
  if (!isUuid(itemId)) {
    return { statusCode: 400, message: 'The item ID is invalid.' }
  }

  let result
  try {
    result = await client
      .from('owned_item_reports')
      .select('id, image_path, moderation_status')
      .eq('id', itemId)
      .eq('moderation_status', 'pending')
      .maybeSingle()
  } catch {
    return { statusCode: 503 }
  }
  if (result?.error) {
    return { statusCode: 503 }
  }
  if (!result?.data) {
    return { statusCode: 404 }
  }
  if (
    result.data.image_path !== null &&
    result.data.image_path !== undefined &&
    !isReportPhotoPath(result.data.image_path, itemId)
  ) {
    return { statusCode: 503 }
  }

  return { item: result.data }
}

function sendManageableItemError(res, error) {
  if (error.statusCode === 400) {
    return sendFailure(res, { statusCode: 400, message: error.message })
  }
  if (error.statusCode === 404) {
    return sendFailure(res, {
      statusCode: 404,
      message: 'Pending item report not found.',
    })
  }
  return sendFailure(res, {
    statusCode: 503,
    message: 'The item service is temporarily unavailable.',
  })
}

async function findActiveCategory(client, name) {
  try {
    const result = await client
      .from('categories')
      .select('id, name, slug')
      .eq('is_active', true)
      .ilike('name', name)
      .maybeSingle()
    return result
  } catch {
    return { error: { code: 'ITEM_SERVICE_UNAVAILABLE' }, data: null }
  }
}

function sendEmptyListing(res, { page, limit }) {
  return sendSuccess(res, {
    message: 'Item reports retrieved.',
    data: {
      items: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 0,
      },
    },
  })
}

async function rollbackCreatedItem(client, itemId) {
  try {
    const result = await client
      .from('items')
      .delete()
      .eq('id', itemId)
      .select('id')
      .maybeSingle()
    return !result?.error && Boolean(result?.data?.id)
  } catch {
    return false
  }
}

async function setItemPhotoPath(client, itemId, imagePath, expectedPath) {
  try {
    const result = await client.rpc('set_item_photo_path', {
      p_item_id: itemId,
      p_image_path: imagePath,
      p_expected_image_path: expectedPath ?? null,
    })
    return result?.error ?? null
  } catch {
    return { code: 'ITEM_SERVICE_UNAVAILABLE' }
  }
}

export function createItemsController({
  publicSupabaseClient,
  serviceRoleSupabaseClient,
}) {
  if (typeof publicSupabaseClient?.from !== 'function') {
    throw new TypeError('A public Supabase client is required for item routes.')
  }
  if (typeof serviceRoleSupabaseClient?.rpc !== 'function') {
    throw new TypeError(
      'A server-side Supabase service-role client is required for guest view tracking.',
    )
  }

  async function listPublicItems(req, res) {
    const parsedQuery = parseItemListQuery(req.query)
    if (parsedQuery.error) {
      return sendFailure(res, {
        statusCode: 400,
        message: parsedQuery.error,
      })
    }

    const filters = parsedQuery.value
    if (filters.category) {
      const categoryResult = await findActiveCategory(
        publicSupabaseClient,
        filters.category,
      )
      if (categoryResult.error) {
        return databaseErrorResponse(res, categoryResult.error)
      }
      if (!categoryResult.data) {
        return sendEmptyListing(res, filters)
      }
      filters.categoryId = categoryResult.data.id
    }

    const start = (filters.page - 1) * filters.limit
    let query
    try {
      query = publicSupabaseClient
        .from('public_item_reports')
        .select(publicItemColumns, { count: 'exact' })

      if (filters.type) {
        query = query.eq('report_type', filters.type)
      }
      if (filters.categoryId) {
        query = query.eq('category_id', filters.categoryId)
      }
      if (filters.location) {
        query = query.ilike('location', `%${filters.location}%`)
      }
      if (filters.keyword) {
        const searchFields =
          filters.type === 'lost'
            ? `title.ilike.%${filters.keyword}%,description.ilike.%${filters.keyword}%,location.ilike.%${filters.keyword}%`
            : `title.ilike.%${filters.keyword}%,location.ilike.%${filters.keyword}%`
        query = query.or(searchFields)
      }

      query = query
        .order('created_at', { ascending: false })
        .range(start, start + filters.limit - 1)
    } catch {
      return databaseErrorResponse(res)
    }

    let result
    try {
      result = await query
    } catch {
      return databaseErrorResponse(res)
    }
    if (result?.error) {
      return reportViewReadErrorResponse(res, result.error)
    }

    const rows = Array.isArray(result?.data) ? result.data : []
    const total = Number.isSafeInteger(result?.count) ? result.count : 0
    const photoUrls = await Promise.all(
      rows.map(async (row) => {
        const photo = await getVisiblePhotoUrl(publicSupabaseClient, row.id)
        return photo.error ? photo : { id: row.id, url: photo.url ?? null }
      }),
    )
    if (photoUrls.some((photo) => photo.error)) {
      return databaseErrorResponse(res)
    }
    const photoUrlById = new Map(
      photoUrls.map((photo) => [photo.id, photo.url]),
    )
    return sendSuccess(res, {
      message: 'Item reports retrieved.',
      data: {
        items: rows.map((row) =>
          serializePublicItem(row, row.category, photoUrlById.get(row.id) ?? null),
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

  async function getPublicItem(req, res) {
    const { itemId } = req.params
    if (!isUuid(itemId)) {
      return sendFailure(res, {
        statusCode: 400,
        message: 'The item ID is invalid.',
      })
    }

    let result
    try {
      result = await publicSupabaseClient
        .from('public_item_reports')
        .select(publicItemColumns)
        .eq('id', itemId)
        .maybeSingle()
    } catch {
      return databaseErrorResponse(res)
    }
    if (result?.error) {
      return reportViewReadErrorResponse(res, result.error)
    }
    if (!result?.data) {
      return sendFailure(res, {
        statusCode: 404,
        message: 'Item report not found.',
      })
    }

    const photo = await getVisiblePhotoUrl(publicSupabaseClient, itemId)
    if (photo.error) {
      return databaseErrorResponse(res)
    }

    return sendSuccess(res, {
      message: 'Item report retrieved.',
      data: {
        item: serializePublicItem(result.data, result.data.category, photo.url ?? null),
      },
    })
  }

  async function recordItemView(req, res) {
    const { itemId } = req.params
    if (!isUuid(itemId)) {
      return sendFailure(res, {
        statusCode: 400,
        message: 'The item ID is invalid.',
      })
    }

    let result
    try {
      const trackingClient = req.user
        ? req.supabase
        : serviceRoleSupabaseClient
      result = await trackingClient.rpc(
        'record_item_view',
        { p_item_id: itemId },
      )
    } catch {
      return databaseErrorResponse(res)
    }
    if (result?.error) {
      return databaseErrorResponse(res, result.error)
    }
    if (result?.data === null || result?.data === undefined) {
      return sendFailure(res, {
        statusCode: 404,
        message: 'Item report not found.',
      })
    }

    const views = Number(result.data)
    if (!Number.isSafeInteger(views) || views < 1) {
      return databaseErrorResponse(res)
    }

    return sendSuccess(res, {
      message: 'Item view recorded.',
      data: { item: { id: itemId, views } },
    })
  }

    async function listMyItemReports(req, res) {
      const parsedQuery = parseItemListQuery(req.query)
      if (parsedQuery.error) {
        return sendFailure(res, {
          statusCode: 400,
          message: parsedQuery.error,
        })
      }

      const filters = parsedQuery.value
      if (filters.category) {
        const categoryResult = await findActiveCategory(
          req.supabase,
          filters.category,
        )
        if (categoryResult.error) {
          return databaseErrorResponse(res, categoryResult.error)
        }
        if (!categoryResult.data) {
          return sendEmptyListing(res, filters)
        }
        filters.categoryId = categoryResult.data.id
      }

      const start = (filters.page - 1) * filters.limit
      let query
      try {
        query = req.supabase
          .from('owned_item_reports')
          .select(managedItemColumns, { count: 'exact' })
          .eq('owner_id', req.user.id)

        if (filters.type) {
          query = query.eq('report_type', filters.type)
        }
        if (filters.categoryId) {
          query = query.eq('category_id', filters.categoryId)
        }
        if (filters.location) {
          query = query.ilike('location', `%${filters.location}%`)
        }
        if (filters.keyword) {
          query = query.or(
            `title.ilike.%${filters.keyword}%,description.ilike.%${filters.keyword}%,location.ilike.%${filters.keyword}%`,
          )
        }
        query = query
          .order('created_at', { ascending: false })
          .range(start, start + filters.limit - 1)
      } catch {
        return databaseErrorResponse(res)
      }

      let result
      try {
        result = await query
      } catch {
        return databaseErrorResponse(res)
      }
      if (result?.error) {
        return reportViewReadErrorResponse(res, result.error)
      }

      const rows = Array.isArray(result?.data) ? result.data : []
      const total = Number.isSafeInteger(result?.count) ? result.count : 0
      const photoUrls = await Promise.all(
        rows.map(async (row) => {
          const photo = await getVisiblePhotoUrl(req.supabase, row.id)
          return photo.error ? photo : { id: row.id, url: photo.url ?? null }
        }),
      )
      if (photoUrls.some((photo) => photo.error)) {
        return databaseErrorResponse(res)
      }
      const photoUrlById = new Map(
        photoUrls.map((photo) => [photo.id, photo.url]),
      )

      return sendSuccess(res, {
        message: 'Your item reports were retrieved.',
        data: {
          items: rows.map((row) =>
            serializeManagedItem(row, photoUrlById.get(row.id) ?? null),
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

    async function getMyItemReport(req, res) {
      const { itemId } = req.params
      if (!isUuid(itemId)) {
        return sendFailure(res, {
          statusCode: 400,
          message: 'The item ID is invalid.',
        })
      }

      let result
      try {
        result = await req.supabase
          .from('owned_item_reports')
          .select(managedItemColumns)
          .eq('id', itemId)
          .eq('owner_id', req.user.id)
          .maybeSingle()
      } catch {
        return databaseErrorResponse(res)
      }
      if (result?.error) {
        return reportViewReadErrorResponse(res, result.error)
      }
      if (!result?.data) {
        return sendFailure(res, {
          statusCode: 404,
          message: 'Your item report was not found.',
        })
      }

      const photo = await getVisiblePhotoUrl(req.supabase, itemId)
      if (photo.error) {
        return databaseErrorResponse(res)
      }
      return sendSuccess(res, {
        message: 'Your item report was retrieved.',
        data: {
          item: serializeManagedItem(result.data, photo.url ?? null),
        },
      })
    }

    async function updateItemReport(req, res) {
      const { itemId } = req.params
      if (!isUuid(itemId)) {
        return sendFailure(res, {
          statusCode: 400,
          message: 'The item ID is invalid.',
        })
      }

      let existingResult
      try {
        existingResult = await req.supabase
          .from('owned_item_reports')
          .select(managedItemColumns)
          .eq('id', itemId)
          .maybeSingle()
      } catch {
        return databaseErrorResponse(res)
      }
      if (existingResult?.error) {
        return databaseErrorResponse(res, existingResult.error)
      }
      if (!existingResult?.data) {
        return sendFailure(res, {
          statusCode: 404,
          message: 'Item report not found.',
        })
      }
      if (existingResult.data.moderation_status !== 'pending') {
        return sendFailure(res, {
          statusCode: 409,
          message: 'This report can no longer be edited because its review status has changed.',
        })
      }

      const parsedBody = parseItemReportUpdateBody(
        req.body,
        existingResult.data.report_type,
      )
      if (parsedBody.error) {
        return sendFailure(res, {
          statusCode: 400,
          message: parsedBody.error,
        })
      }

      const report = parsedBody.value
      const update = {}
      const databaseFields = {
        title: 'title',
        description: 'description',
        keywords: 'keywords',
        location: 'location',
        occurrenceDate: 'occurrence_date',
        timeRange: 'time_range',
        color: 'color',
        brand: 'brand',
        condition: 'item_condition',
      }
      for (const [field, databaseField] of Object.entries(databaseFields)) {
        if (Object.hasOwn(report, field)) {
          update[databaseField] = report[field]
        }
      }

      if (
        Object.hasOwn(report, 'category')
        && report.category !== existingResult.data.category_name
      ) {
        const categoryResult = await findActiveCategory(req.supabase, report.category)
        if (categoryResult.error) {
          return databaseErrorResponse(res, categoryResult.error)
        }
        if (!categoryResult.data) {
          return sendFailure(res, {
            statusCode: 400,
            message: 'Select an available item category.',
          })
        }
        update.category_id = categoryResult.data.id
      }

      let updateResult
      try {
        updateResult = await req.supabase
          .from('items')
          .update(update)
          .eq('id', itemId)
          .eq('moderation_status', 'pending')
          .select('id')
          .maybeSingle()
      } catch {
        return databaseErrorResponse(res)
      }
      if (updateResult?.error) {
        if (['23514', '23503', '22P02'].includes(updateResult.error.code)) {
          return sendFailure(res, {
            statusCode: 400,
            message: 'The item report contains invalid data.',
          })
        }
        if (updateResult.error.code === '40001') {
          return sendFailure(res, {
            statusCode: 409,
            message: 'This report changed while you were editing. Reload and try again.',
          })
        }
        return databaseErrorResponse(res, updateResult.error)
      }
      if (!updateResult?.data) {
        return sendFailure(res, {
          statusCode: 409,
          message: 'This report can no longer be edited because its review status has changed.',
        })
      }

      let updatedResult
      try {
        updatedResult = await req.supabase
          .from('owned_item_reports')
          .select(managedItemColumns)
          .eq('id', itemId)
          .maybeSingle()
      } catch {
        return databaseErrorResponse(res)
      }
      if (updatedResult?.error || !updatedResult?.data) {
        return databaseErrorResponse(res, updatedResult?.error)
      }

      const photo = await getVisiblePhotoUrl(req.supabase, itemId)
      if (photo.error) {
        return databaseErrorResponse(res)
      }
      return sendSuccess(res, {
        message: 'Your item report was updated.',
        data: {
          item: serializeManagedItem(updatedResult.data, photo.url ?? null),
        },
      })
    }

  async function createItemReport(req, res) {
    const parsedBody = parseItemReportBody(req.body)
    if (parsedBody.error) {
      return sendFailure(res, {
        statusCode: 400,
        message: parsedBody.error,
      })
    }
    const report = parsedBody.value

    if (report.relatedLostReportId) {
      let relatedReportResult
      try {
        relatedReportResult = await publicSupabaseClient
          .from('public_item_reports')
          .select('id')
          .eq('id', report.relatedLostReportId)
          .eq('report_type', 'lost')
          .maybeSingle()
      } catch {
        return databaseErrorResponse(res)
      }
      if (relatedReportResult?.error) {
        return databaseErrorResponse(res, relatedReportResult.error)
      }
      if (!relatedReportResult?.data) {
        return sendFailure(res, {
          statusCode: 400,
          message: 'The linked Lost Item report is not available.',
        })
      }
    }

    const categoryResult = await findActiveCategory(
      req.supabase,
      report.category,
    )
    if (categoryResult.error) {
      return databaseErrorResponse(res, categoryResult.error)
    }
    if (!categoryResult.data) {
      return sendFailure(res, {
        statusCode: 400,
        message: 'Select an available item category.',
      })
    }

    const itemInsert = {
      report_type: report.reportType,
      category_id: categoryResult.data.id,
      title: report.title,
      description: report.description,
      keywords: report.keywords,
      location: report.location,
      occurrence_date: report.occurrenceDate,
      time_range: report.timeRange,
      color: report.color,
      brand: report.brand,
      item_condition: report.condition,
      ...(report.relatedLostReportId
        ? { related_lost_report_id: report.relatedLostReportId }
        : {}),
    }

    let itemResult
    try {
      itemResult = await req.supabase
        .from('items')
        .insert(itemInsert)
        .select(createdItemColumns)
        .single()
    } catch {
      return databaseErrorResponse(res)
    }
    if (itemResult?.error || !itemResult?.data) {
      if (['23514', '23503', '22P02'].includes(itemResult?.error?.code)) {
        return sendFailure(res, {
          statusCode: 400,
          message: 'The item report contains invalid data.',
        })
      }
      return databaseErrorResponse(res, itemResult?.error)
    }

    const item = itemResult.data
    item.moderation_status = 'pending'
    let photoPath = null
    if (req.file) {
      const photoResult = await uploadItemPhoto(req.supabase, item.id, req.file)
      if (photoResult.error) {
        const cleaned = await removePhotoFile(req.supabase, photoResult.path)
        const rolledBack = cleaned
          ? await rollbackCreatedItem(req.supabase, item.id)
          : false
        return sendFailure(res, {
          statusCode: 503,
          message:
            cleaned && rolledBack
              ? photoResult.stage === 'upload'
                ? 'The item photo could not be uploaded. Please try again.'
                : 'The item photo could not be attached to this report. Please try again.'
              : 'The report could not be finalized. Please contact support before resubmitting.',
        })
      }
      photoPath = photoResult.path
    }

    if (report.uniqueIdentifier || report.contactPreference !== 'platform') {
      let privateResult
      try {
        privateResult = await req.supabase.from('item_private_details').insert({
          item_id: item.id,
          unique_identifier: report.uniqueIdentifier,
          contact_preference: report.contactPreference,
        })
      } catch {
        privateResult = { error: { code: 'ITEM_SERVICE_UNAVAILABLE' } }
      }

      if (privateResult?.error) {
        const photoCleaned = await removePhotoFile(req.supabase, photoPath)
        if (!photoCleaned) {
          return sendFailure(res, {
            statusCode: 503,
            message:
              'The report could not be finalized. Please contact support before resubmitting.',
          })
        }
        const rolledBack = await rollbackCreatedItem(req.supabase, item.id)
        if (!rolledBack) {
          return sendFailure(res, {
            statusCode: 503,
            message:
              'Report submission could not be completed. Please contact support before trying again.',
          })
        }
        return databaseErrorResponse(res, privateResult.error)
      }
    }

    if (req.user.role === 'admin') {
      let approvalResult
      try {
        approvalResult = await req.supabase.rpc(
          'approve_own_admin_item_report',
          { p_item_id: item.id },
        )
      } catch {
        return sendFailure(res, {
          statusCode: 503,
          message:
            'Your report was saved, but automatic approval could not be confirmed. Check My Reports before resubmitting.',
        })
      }

      if (
        approvalResult?.error ||
        approvalResult?.data?.itemId !== item.id ||
        approvalResult?.data?.moderationStatus !== 'approved'
      ) {
        return sendFailure(res, {
          statusCode: approvalResult?.error?.code === '42501' ? 403 : 503,
          message:
            'Your report was saved, but automatic approval could not be confirmed. Check My Reports before resubmitting.',
        })
      }
      item.moderation_status = approvalResult.data.moderationStatus
    }

    const responseItem = serializePublicItem(
      {
        ...item,
        description: report.description,
        keywords: report.keywords,
        time_range: report.timeRange,
        color: report.color,
        brand: report.brand,
      },
      categoryResult.data,
    )
    responseItem.moderationStatus = item.moderation_status

    return sendSuccess(res, {
      statusCode: 201,
      message:
        item.moderation_status === 'approved'
          ? 'Your item report has been approved and is now publicly visible.'
          : 'Item report submitted for review.',
      data: {
        item: responseItem,
      },
    })
  }

  async function replaceItemPhoto(req, res) {
    const access = await findManageableItem(req.supabase, req.params.itemId)
    if (access.error || !access.item) {
      return sendManageableItemError(res, access)
    }
    if (!req.file) {
      return sendFailure(res, {
        statusCode: 400,
        message: 'Choose a photo to upload.',
      })
    }

    const previousPhotoPath = access.item.image_path
    const uploadResult = await uploadItemPhoto(
      req.supabase,
      access.item.id,
      req.file,
      previousPhotoPath ?? null,
    )
    if (uploadResult.error) {
      const cleaned = await removePhotoFile(req.supabase, uploadResult.path)
      if (cleaned && uploadResult.errorCode === '40001') {
        return databaseErrorResponse(res, { code: '40001' })
      }
      return sendFailure(res, {
        statusCode: 503,
        message: cleaned
          ? uploadResult.stage === 'upload'
            ? 'The item photo could not be replaced. Please try again.'
            : 'The item photo could not be attached to this report. Please try again.'
          : 'The photo replacement could not be finalized. Please contact support.',
      })
    }

    if (
      previousPhotoPath &&
      previousPhotoPath !== uploadResult.path &&
      !(await removePhotoFile(req.supabase, previousPhotoPath))
    ) {
      return sendFailure(res, {
        statusCode: 503,
        message:
          'The new photo was saved, but the previous photo could not be removed. Please contact support.',
      })
    }

    return sendSuccess(res, {
      message: 'Item photo updated.',
      data: { item: { id: access.item.id, photoUpdated: true } },
    })
  }

  async function removeItemPhoto(req, res) {
    const access = await findManageableItem(req.supabase, req.params.itemId)
    if (access.error || !access.item) {
      return sendManageableItemError(res, access)
    }
    if (!access.item.image_path) {
      return sendFailure(res, {
        statusCode: 404,
        message: 'This item report does not have a photo.',
      })
    }

    const fileRemoved = await removePhotoFile(
      req.supabase,
      access.item.image_path,
    )
    if (!fileRemoved) {
      return sendFailure(res, {
        statusCode: 503,
        message: 'The item photo could not be removed. Please try again.',
      })
    }

    const updateError = await setItemPhotoPath(
      req.supabase,
      access.item.id,
      null,
      access.item.image_path,
    )
    if (updateError) {
      return databaseErrorResponse(res, updateError)
    }

    return sendSuccess(res, {
      message: 'Item photo removed.',
      data: { item: { id: access.item.id, photoRemoved: true } },
    })
  }

  return {
    createItemReport,
    getPublicItem,
    getMyItemReport,
    listMyItemReports,
    listPublicItems,
    recordItemView,
    removeItemPhoto,
    replaceItemPhoto,
    updateItemReport,
  }
}
