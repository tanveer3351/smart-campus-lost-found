function AdminSearchBar({
  ariaLabel,
  className = '',
  filterDefinitions,
  filterValues,
  onFilterChange,
  onSearchChange,
  searchLabel,
  searchValue,
  statusText,
  searchPlaceholder,
}) {
  return (
    <div
      className={`admin-filter-bar${className ? ` ${className}` : ''}`}
      aria-label={ariaLabel}
    >
      <label className="admin-search-field">
        <span className="admin-visually-hidden">{searchLabel}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          type="search"
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </label>
      {filterDefinitions.map(({ name, label, options }) => (
        <label key={name}>
          <span className="admin-visually-hidden">{label}</span>
          <select
            value={filterValues[name]}
            onChange={(event) => onFilterChange(name, event.target.value)}
          >
            {options.map(({ value, label: optionLabel }) => (
              <option key={value} value={value}>
                {optionLabel}
              </option>
            ))}
          </select>
        </label>
      ))}
      <span className="admin-filter-note" aria-live="polite">
        {statusText}
      </span>
    </div>
  )
}

function AdminDataTable({ ariaLabel, columns, emptyTitle, emptyDescription, hasNoResults, children }) {
  return (
    <div className="admin-table-wrap" role="region" aria-label={ariaLabel} tabIndex={0}>
      <table className="admin-data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {children}
          <tr hidden={!hasNoResults}>
            <td colSpan={columns.length}>
              <div className="admin-table-empty">
                <strong>{emptyTitle}</strong>
                <p>{emptyDescription}</p>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export { AdminDataTable, AdminSearchBar }
export default AdminDataTable
