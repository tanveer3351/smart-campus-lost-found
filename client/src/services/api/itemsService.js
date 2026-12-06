import { apiClient } from './apiClient.js'

function authenticatedOptions(signal) {
  return signal ? { auth: true, signal } : { auth: true }
}

export function createItemsApiService(client = apiClient) {
  return {
    listItems(query, { signal } = {}) {
      return client.get('items', { query, signal })
    },
    getItem(itemId, { signal } = {}) {
      return client.get(`items/${encodeURIComponent(itemId)}`, { signal })
    },
    listMyItems(query, { signal } = {}) {
      return client.get('items/mine', {
        ...authenticatedOptions(signal),
        query,
      })
    },
    getMyItem(itemId, { signal } = {}) {
      return client.get(`items/mine/${encodeURIComponent(itemId)}`, {
        ...authenticatedOptions(signal),
      })
    },
    updateItemReport(itemId, body, { signal } = {}) {
      return client.patch(
        `items/${encodeURIComponent(itemId)}`,
        body,
        authenticatedOptions(signal),
      )
    },
    createItemReport(formData, { signal } = {}) {
      return client.post('items', formData, authenticatedOptions(signal))
    },
    replaceItemPhoto(itemId, formData, { signal } = {}) {
      return client.put(`items/${encodeURIComponent(itemId)}/photo`, formData, {
        ...authenticatedOptions(signal),
      })
    },
    removeItemPhoto(itemId, { signal } = {}) {
      return client.delete(`items/${encodeURIComponent(itemId)}/photo`, {
        ...authenticatedOptions(signal),
      })
    },
  }
}

export const {
  createItemReport,
  getItem,
  getMyItem,
  listItems,
  listMyItems,
  removeItemPhoto,
  replaceItemPhoto,
  updateItemReport,
} = createItemsApiService()
