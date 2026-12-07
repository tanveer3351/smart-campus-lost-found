import { apiClient } from './apiClient.js'

function authenticatedOptions(signal) {
  return signal ? { auth: true, signal } : { auth: true }
}

export function createCategoriesApiService(client = apiClient) {
  return {
    listCategories({ signal } = {}) {
      return client.get('categories', { signal })
    },
    listAdminCategories({ signal } = {}) {
      return client.get('admin/categories', { auth: true, signal })
    },
    createAdminCategory(name, { signal } = {}) {
      return client.post(
        'admin/categories',
        { name },
        authenticatedOptions(signal),
      )
    },
    updateAdminCategory(categoryId, body, { signal } = {}) {
      return client.patch(
        `admin/categories/${encodeURIComponent(categoryId)}`,
        body,
        authenticatedOptions(signal),
      )
    },
  }
}

export const {
  createAdminCategory,
  listAdminCategories,
  listCategories,
  updateAdminCategory,
} = createCategoriesApiService()
