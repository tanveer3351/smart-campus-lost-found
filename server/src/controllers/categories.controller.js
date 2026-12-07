import { sendFailure, sendSuccess } from '../utils/apiResponse.js'
import {
  parseCreateAdminCategoryBody,
  parseUpdateAdminCategoryBody,
} from '../utils/categoryValidation.js'
import { isUuid } from '../utils/itemValidation.js'

const publicCategoryColumns = 'id,name,slug'
const adminCategoryColumns = 'id,name,slug,is_active,created_at,updated_at'

function serviceFailure(res) {
  return sendFailure(res, {
    statusCode: 503,
    message: 'Category management is temporarily unavailable.',
  })
}

function serializeCategory(category) {
  if (!category || typeof category !== 'object') {
    return null
  }
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    isActive: category.is_active,
    createdAt: category.created_at,
    updatedAt: category.updated_at,
  }
}

function categoryRpcFailure(res, error) {
  if (error?.code === '23505') {
    return sendFailure(res, {
      statusCode: 409,
      message: 'A category with that name already exists.',
    })
  }
  if (error?.code === '22023') {
    return sendFailure(res, {
      statusCode: 400,
      message: 'The category details are invalid.',
    })
  }
  if (error?.code === 'P0002') {
    return sendFailure(res, {
      statusCode: 404,
      message: 'Category not found.',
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

async function listCategories(res, publicSupabaseClient) {
  let result
  try {
    result = await publicSupabaseClient
      .from('categories')
      .select(publicCategoryColumns)
      .eq('is_active', true)
      .order('name', { ascending: true })
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return serviceFailure(res)
  }
  return sendSuccess(res, {
    message: 'Available categories were retrieved.',
    data: {
      categories: (Array.isArray(result?.data) ? result.data : []).map(
        (category) => ({
          id: category.id,
          name: category.name,
          slug: category.slug,
        }),
      ),
    },
  })
}

async function listAdminCategories(req, res) {
  let result
  try {
    result = await req.supabase
      .from('categories')
      .select(adminCategoryColumns)
      .order('name', { ascending: true })
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return serviceFailure(res)
  }
  return sendSuccess(res, {
    message: 'Categories were retrieved.',
    data: {
      categories: (Array.isArray(result?.data) ? result.data : [])
        .map(serializeCategory),
    },
  })
}

async function createAdminCategory(req, res) {
  const parsedBody = parseCreateAdminCategoryBody(req.body)
  if (parsedBody.error) {
    return sendFailure(res, { statusCode: 400, message: parsedBody.error })
  }
  let result
  try {
    result = await req.supabase.rpc('create_admin_category', {
      p_name: parsedBody.value.name,
    })
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return categoryRpcFailure(res, result.error)
  }
  const category = serializeCategory(result?.data)
  if (!category) {
    return serviceFailure(res)
  }
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created.',
    data: { category },
  })
}

async function updateAdminCategory(req, res) {
  const { categoryId } = req.params
  if (!isUuid(categoryId)) {
    return sendFailure(res, {
      statusCode: 400,
      message: 'The category ID is invalid.',
    })
  }
  const parsedBody = parseUpdateAdminCategoryBody(req.body)
  if (parsedBody.error) {
    return sendFailure(res, { statusCode: 400, message: parsedBody.error })
  }
  let result
  try {
    result = await req.supabase.rpc('update_admin_category', {
      p_category_id: categoryId,
      p_name: parsedBody.value.name,
      p_is_active: parsedBody.value.isActive,
    })
  } catch {
    return serviceFailure(res)
  }
  if (result?.error) {
    return categoryRpcFailure(res, result.error)
  }
  const category = serializeCategory(result?.data)
  if (!category) {
    return serviceFailure(res)
  }
  return sendSuccess(res, {
    message: 'Category updated.',
    data: { category },
  })
}

export {
  createAdminCategory,
  listAdminCategories,
  listCategories,
  updateAdminCategory,
}
