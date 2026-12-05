import { AdminSearchBar } from '../../components/admin/AdminListControls.jsx'
import { AdminPageHeading, AdminPrototypeNotice } from '../../components/admin/AdminPageElements.jsx'
import useAdminSearch from '../../hooks/useAdminSearch.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const noFilters = []

const categories = [
  { initial: 'E', name: 'Electronics' },
  { initial: 'B', name: 'Books' },
  { initial: 'C', name: 'Clothing' },
  { initial: 'K', name: 'Keys' },
  { initial: 'I', name: 'ID Card' },
  { initial: 'B', name: 'Bag' },
  { initial: 'J', name: 'Jewelry' },
  { initial: 'S', name: 'Sports' },
  { initial: 'O', name: 'Other' },
].map((category) => ({
  ...category,
  searchText: `${category.initial} ${category.name}`,
  filters: {},
}))

function AdminCategoriesPage() {
  useDashboardPageMetadata('Categories | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const search = useAdminSearch(
    categories,
    'Search the current category options.',
    noFilters,
  )

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title="Categories"
          description="Review the item categories currently shown in report forms and listings."
          badge="CATEGORY MANAGEMENT"
        />
        <AdminPrototypeNotice label="Read-only prototype">
          these category choices are hard-coded in the current frontend and cannot be changed
          here.
        </AdminPrototypeNotice>

        <section
          className="dashboard-panel admin-content-panel admin-category-list"
          aria-labelledby="category-list-title"
        >
          <div className="admin-list-heading">
            <div>
              <p className="admin-section-kicker">CURRENT FORM OPTIONS</p>
              <h2 id="category-list-title">Categories in use</h2>
            </div>
            <button className="admin-disabled-button" type="button" disabled>
              Add category
            </button>
          </div>
          <p className="admin-panel-description">
            These values are currently listed in the report and lost-items forms. A shared
            category source is needed before changes can safely update all pages.
          </p>
          <AdminSearchBar
            className="admin-category-filter"
            filterDefinitions={noFilters}
            filterValues={search.filterValues}
            onFilterChange={search.updateFilter}
            onSearchChange={search.setSearchValue}
            searchLabel="Search categories"
            searchValue={search.searchValue}
            statusText={search.statusText}
            searchPlaceholder="Search categories"
          />
          <ul className="admin-category-grid" aria-label="Current item categories">
            {categories.map((category) => (
              <li
                data-admin-search-item
                hidden={!search.visibleRecords.includes(category)}
                key={category.name}
              >
                <span className="admin-category-swatch" aria-hidden="true">
                  {category.initial}
                </span>
                <span>{category.name}</span>
              </li>
            ))}
            <li className="admin-category-search-empty" hidden={!search.hasNoResults}>
              No categories match your search.
            </li>
          </ul>
          <p className="admin-category-footnote">
            Changes are disabled so current reports and filters cannot become inconsistent.
          </p>
        </section>

        <section className="admin-policy-card" aria-labelledby="category-safety-title">
          <span className="admin-panel-symbol admin-panel-symbol-blue" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <div>
            <h2 id="category-safety-title">Keep category changes consistent</h2>
            <p>
              Before enabling add, rename, or archive actions, connect one shared category source
              to report forms, search filters, and existing report records.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

export default AdminCategoriesPage
