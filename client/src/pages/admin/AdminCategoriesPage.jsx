import { useMemo, useState } from 'react'
import { AdminSearchBar } from '../../components/admin/AdminListControls.jsx'
import { AdminPageHeading } from '../../components/admin/AdminPageElements.jsx'
import useAdminSearch from '../../hooks/useAdminSearch.js'
import useCategories from '../../hooks/useCategories.js'
import useDashboardPageMetadata from '../../hooks/useDashboardPageMetadata.js'
import {
  createAdminCategory,
  updateAdminCategory,
} from '../../services/api/categoriesService.js'

const noFilters = []

function AdminCategoriesPage() {
  useDashboardPageMetadata('Categories | Admin | Smart Campus Lost & Found', [
    'admin-dashboard-page',
  ])
  const {
    categories: savedCategories,
    error: loadError,
    isLoading,
    refetch,
  } = useCategories({ admin: true })
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const [editingCategoryId, setEditingCategoryId] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [categoryFeedback, setCategoryFeedback] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [busyCategoryId, setBusyCategoryId] = useState('')
  const [actionError, setActionError] = useState('')
  const categories = useMemo(
    () =>
      savedCategories.map((category) => ({
        ...category,
        initial: category.name.charAt(0).toUpperCase(),
        searchText: `${category.name} ${category.isActive ? 'active' : 'inactive'}`,
      })),
    [savedCategories],
  )
  const activeCount = savedCategories.filter((category) => category.isActive).length
  const search = useAdminSearch(
    categories,
    `${activeCount} active ${activeCount === 1 ? 'category' : 'categories'}`,
    noFilters,
  )

  const openAddForm = () => {
    setEditingCategoryId('')
    setCategoryName('')
    setIsAddingCategory(true)
    setCategoryError('')
    setActionError('')
    setCategoryFeedback('')
  }

  const openEditForm = (category) => {
    setEditingCategoryId(category.id)
    setCategoryName(category.name)
    setIsAddingCategory(false)
    setCategoryError('')
    setActionError('')
    setCategoryFeedback('')
  }

  const closeForm = () => {
    setIsAddingCategory(false)
    setEditingCategoryId('')
    setCategoryName('')
    setCategoryError('')
  }

  const submitCategory = async (event) => {
    event.preventDefault()
    const newName = categoryName.trim()
    if (!newName || Array.from(newName).length > 40) {
      setCategoryError('Enter a category name between 1 and 40 characters.')
      return
    }

    setIsSaving(true)
    setCategoryError('')
    setCategoryFeedback('')
    try {
      if (editingCategoryId) {
        await updateAdminCategory(editingCategoryId, {
          name: newName,
          isActive:
            savedCategories.find(({ id }) => id === editingCategoryId)?.isActive
            ?? true,
        })
        setCategoryFeedback(`"${newName}" was updated.`)
      } else {
        await createAdminCategory(newName)
        setCategoryFeedback(`"${newName}" was added and is available in report forms.`)
      }
      closeForm()
      search.setSearchValue('')
      refetch()
    } catch (error) {
      setCategoryError(error?.message || 'The category could not be saved.')
    } finally {
      setIsSaving(false)
    }
  }

  const toggleCategoryActive = async (category) => {
    const nextIsActive = !category.isActive
    if (
      !nextIsActive
      && !window.confirm(
        `Deactivate "${category.name}"? Existing reports keep this category, but it will no longer be offered for new reports.`,
      )
    ) {
      return
    }

    setBusyCategoryId(category.id)
    setActionError('')
    setCategoryFeedback('')
    try {
      await updateAdminCategory(category.id, {
        name: category.name,
        isActive: nextIsActive,
      })
      setCategoryFeedback(
        nextIsActive
          ? `"${category.name}" is active and available in report forms.`
          : `"${category.name}" was deactivated. Existing reports are unchanged.`,
      )
      refetch()
    } catch (error) {
      setActionError(error?.message || 'The category status could not be updated.')
    } finally {
      setBusyCategoryId('')
    }
  }

  return (
    <main className="admin-dashboard-main">
      <div className="admin-dashboard-content">
        <AdminPageHeading
          title="Categories"
          description="Manage the options people use to describe lost and found items."
          badge="CATEGORY MANAGEMENT"
        />

        <section
          className="dashboard-panel admin-content-panel admin-category-list"
          aria-labelledby="category-list-title"
          aria-busy={isLoading}
        >
          <div className="admin-list-heading">
            <div>
              <p className="admin-section-kicker">SHARED REPORT OPTIONS</p>
              <h2 id="category-list-title">Item categories</h2>
            </div>
            <button
              className="admin-add-category-button"
              type="button"
              aria-expanded={isAddingCategory}
              aria-controls={isAddingCategory ? 'admin-category-form' : undefined}
              onClick={openAddForm}
            >
              Add category
            </button>
          </div>
          <p className="admin-panel-description">
            Active categories appear in report forms and search filters. Deactivating a category
            keeps it on existing reports.
          </p>

          {loadError && (
            <div className="admin-category-load-error" role="alert">
              <span>{loadError.message || 'Categories could not be loaded.'}</span>
              <button type="button" onClick={refetch}>Try again</button>
            </div>
          )}
          {actionError && (
            <p className="admin-category-error" role="alert">{actionError}</p>
          )}

          {(isAddingCategory || editingCategoryId) && (
            <form
              className="admin-category-form"
              id="admin-category-form"
              noValidate
              onSubmit={submitCategory}
            >
              <div className="admin-category-form-field">
                <label htmlFor="admin-category-name">
                  {editingCategoryId ? 'Category name' : 'New category name'}
                </label>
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
                  disabled={isSaving}
                />
                {categoryError && (
                  <p className="admin-category-error" id="admin-category-error" role="alert">
                    {categoryError}
                  </p>
                )}
              </div>
              <button className="admin-category-form-submit" type="submit" disabled={isSaving}>
                {isSaving ? 'Saving...' : editingCategoryId ? 'Save changes' : 'Add category'}
              </button>
              <button
                className="admin-category-form-cancel"
                type="button"
                onClick={closeForm}
                disabled={isSaving}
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

          {isLoading && savedCategories.length === 0 ? (
            <p className="admin-category-loading" role="status">Loading categories...</p>
          ) : (
            <ul className="admin-category-grid" aria-label="Item categories">
              {search.visibleRecords.map((category) => (
                <li
                  className={category.isActive ? '' : 'is-inactive'}
                  key={category.id}
                >
                  <span className="admin-category-swatch" aria-hidden="true">
                    {category.initial}
                  </span>
                  <span className="admin-category-details">
                    <strong>{category.name}</strong>
                    <span className={`admin-category-status${category.isActive ? ' is-active' : ''}`}>
                      {category.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </span>
                  <span className="admin-category-actions">
                    <button
                      type="button"
                      onClick={() => openEditForm(category)}
                      disabled={isSaving || Boolean(busyCategoryId)}
                      aria-label={`Rename ${category.name}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={category.isActive ? 'is-danger' : 'is-reactivate'}
                      onClick={() => toggleCategoryActive(category)}
                      disabled={isSaving || Boolean(busyCategoryId)}
                      aria-label={`${category.isActive ? 'Deactivate' : 'Reactivate'} ${category.name}`}
                    >
                      {busyCategoryId === category.id
                        ? 'Saving...'
                        : category.isActive
                          ? 'Deactivate'
                          : 'Reactivate'}
                    </button>
                  </span>
                </li>
              ))}
              <li className="admin-category-search-empty" hidden={!search.hasNoResults}>
                {savedCategories.length
                  ? 'No categories match your search.'
                  : 'No categories are available.'}
              </li>
            </ul>
          )}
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
            <h2 id="category-safety-title">Changes stay consistent</h2>
            <p>
              Category changes are saved for everyone. Deactivation is reversible and does not
              remove or alter existing reports.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

export default AdminCategoriesPage
