import useApiRequest from './useApiRequest.js'
import {
  listAdminCategories,
  listCategories,
} from '../services/api/categoriesService.js'

function useCategories({ admin = false } = {}) {
  const request = admin ? listAdminCategories : listCategories
  const { data, error, isLoading, refetch } = useApiRequest(request)

  return {
    categories: Array.isArray(data?.categories) ? data.categories : [],
    error,
    isLoading,
    refetch,
  }
}

export default useCategories
