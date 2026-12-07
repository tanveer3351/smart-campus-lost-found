export async function fetchRecentReport(fetchItems, type, { signal } = {}) {
  try {
    const response = await fetchItems(
      { type, limit: 3 },
      signal ? { signal } : {},
    )
    return {
      items: Array.isArray(response?.items) ? response.items : [],
      error: null,
    }
  } catch {
    return {
      items: [],
      error: `Recent ${type} reports could not be loaded. Please try again.`,
    }
  }
}
