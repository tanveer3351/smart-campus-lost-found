import { useMemo, useState } from 'react'
import { AdminSearchBar } from '../../components/admin/AdminListControls.jsx'
import { AdminPageHeading, AdminPrototypeNotice } from '../../components/admin/AdminPageElements.jsx'
import { itemCategories } from '../../data/items.js'
import useAdminSearch from '../../hooks/useAdminSearch.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'

const noFilters = []

function AdminCategoriesPage() {
  useDashboardPageMetadata('Categories | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const [categoryNames, setCategoryNames] = useState(itemCategories)
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [categoryFeedback, setCategoryFeedback] = useState('')
  const categories = useMemo(
    () =>
      categoryNames.map((name) => {
        const initial = name.charAt(0).toUpperCase()
        return {
          initial,
          name,
          searchText: `${initial} ${name}`,
        }
      }),
    [categoryNames],
  )
  const search = useAdminSearch(
    categories,
    'Search the preview category options.',
    noFilters,
  )

  const submitCategory = (event) => {
    event.preventDefault()
    const newName = categoryName.trim()

    if (!newName) {
      setCategoryError('Enter a category name.')
      setCategoryFeedback('')
      return
    }

    const isDuplicate = categoryNames.some(
      (name) => name.toLocaleLowerCase() === newName.toLocaleLowerCase(),
    )
    if (isDuplicate) {
      setCategoryError('That category already exists.')
      setCategoryFeedback('')
      return
    }

    setCategoryNames((currentNames) => [...currentNames, newName])
    setCategoryName('')
    setCategoryError('')
    setIsAddingCategory(false)
    search.setSearchValue('')
    setCategoryFeedback(
      `"${newName}" was added to this page's preview only; it is not saved or shared.`,
    )
  }

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title="Categories"
          description="Review the available category options and add entries to this page's preview."
          badge="CATEGORY MANAGEMENT"
        />
        <AdminPrototypeNotice label="Frontend-only preview">
          New categories remain in this page's temporary state. They are not saved, shared, or
          added to report forms.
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
            <button
              className="admin-add-category-button"
              type="button"
              aria-expanded={isAddingCategory}
              aria-controls={isAddingCategory ? 'admin-category-form' : undefined}
              onClick={() => {
                setIsAddingCategory(true)
                setCategoryError('')
                setCategoryFeedback('')
              }}
            >
              Add category
            </button>
          </div>
          <p className="admin-panel-description">
            The built-in options are shared by existing forms. Categories added here affect only
            this page until a shared category source is connected.
          </p>
          {isAddingCategory && (
            <form
              className="admin-category-form"
              id="admin-category-form"
              noValidate
              onSubmit={submitCategory}
            >
              <div className="admin-category-form-field">
                <label htmlFor="admin-category-name">Category name</label>
                <input
                  autoFocus
                  id="admin-category-name"
                  name="categoryName"
                  type="text"
                  value={categoryName}
                  maxLength="40"
                  required
                  aria-invalid={Boolean(categoryError)}
                  aria-describedby={categoryError ? 'admin-category-error' : undefined}
                  onChange={(event) => {
                    setCategoryName(event.target.value)
                    setCategoryError('')
                  }}
                />
                {categoryError && (
                  <p className="admin-category-error" id="admin-category-error" role="alert">
                    {categoryError}
                  </p>
                )}
              </div>
              <button className="admin-category-form-submit" type="submit">
                Add category
              </button>
              <button
                className="admin-category-form-cancel"
                type="button"
                onClick={() => {
                  setIsAddingCategory(false)
                  setCategoryName('')
                  setCategoryError('')
                }}
              >
                Cancel
              </button>
            </form>
          )}
          <p className="admin-category-feedback" role="status" aria-live="polite" hidden={!categoryFeedback}>
            {categoryFeedback}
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
            Preview additions stay on this page and do not update reports, filters, or other
            users.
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
              A shared category source is still needed before new categories update report forms,
              search filters, or existing report records.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

export default AdminCategoriesPage
