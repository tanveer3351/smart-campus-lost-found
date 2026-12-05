import { useMemo, useState } from 'react'

function useAdminSearch(records, defaultStatus, filterDefinitions = []) {
  const [searchValue, setSearchValue] = useState('')
  const [filterValues, setFilterValues] = useState(() =>
    Object.fromEntries(filterDefinitions.map(({ name }) => [name, ''])),
  )

  const visibleRecords = useMemo(() => {
    const query = searchValue.trim().toLocaleLowerCase()

    return records.filter((record) => {
      const matchesQuery = record.searchText.toLocaleLowerCase().includes(query)
      const matchesFilters = filterDefinitions.every(
        ({ name }) => !filterValues[name] || record.filters[name] === filterValues[name],
      )

      return matchesQuery && matchesFilters
    })
  }, [filterDefinitions, filterValues, records, searchValue])

  const hasActiveFilters =
    searchValue.trim() || Object.values(filterValues).some((value) => value)
  const statusText = hasActiveFilters
    ? `${visibleRecords.length} of ${records.length} results shown.`
    : defaultStatus

  const updateFilter = (name, value) => {
    setFilterValues((currentValues) => ({ ...currentValues, [name]: value }))
  }

  return {
    filterValues,
    hasNoResults: visibleRecords.length === 0,
    searchValue,
    setSearchValue,
    statusText,
    updateFilter,
    visibleRecords,
  }
}

export default useAdminSearch
