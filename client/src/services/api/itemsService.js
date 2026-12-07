import { apiClient } from './apiClient.js'

let viewVisitSequence = 0

export function createItemViewVisitId() {
  viewVisitSequence += 1
  return `item-view-${viewVisitSequence}`
}

function authenticatedOptions(signal) {
  return signal ? { auth: true, signal } : { auth: true }
}

export function createItemsApiService(client = apiClient) {
  const viewRequests = new Map()

  return {
    listItems(query, { signal } = {}) {
      return client.get('items', { query, signal })
    },
    getItem(itemId, { signal } = {}) {
      return client.get(`items/${encodeURIComponent(itemId)}`, { signal })
    },
    recordItemView(itemId, visitKey, { authenticated = false } = {}) {
      if (typeof visitKey !== 'string' || visitKey.length === 0) {
        throw new TypeError('A report visit key is required.')
      }

      const requestKey = JSON.stringify([itemId, visitKey])
      if (!viewRequests.has(requestKey)) {
        if (viewRequests.size >= 100) {
          viewRequests.delete(viewRequests.keys().next().value)
        }
        const request = client.post(
          `items/${encodeURIComponent(itemId)}/views`,
          undefined,
          authenticated ? { auth: true } : {},
        )
        viewRequests.set(requestKey, request)
        request.then(undefined, () => viewRequests.delete(requestKey))
      }
      return viewRequests.get(requestKey)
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
  recordItemView,
  removeItemPhoto,
  replaceItemPhoto,
  updateItemReport,
} = createItemsApiService()
