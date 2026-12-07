function parseCategoryName(value) {
  if (typeof value !== 'string') {
    return null
  }
  const name = value.trim()
  const length = Array.from(name).length
  return (
    length >= 1
    && length <= 40
    && !/[\u0000-\u001f\u007f]/.test(name)
  )
    ? name
    : null
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseCreateAdminCategoryBody(body) {
  if (!isRecord(body) || Object.keys(body).some((key) => key !== 'name')) {
    return { error: 'Enter a category name.' }
  }
  const name = parseCategoryName(body.name)
  return name
    ? { value: { name } }
    : { error: 'Category names must be between 1 and 40 characters.' }
}

function parseUpdateAdminCategoryBody(body) {
  if (
    !isRecord(body)
    || Object.keys(body).some((key) => !['name', 'isActive'].includes(key))
    || !Object.hasOwn(body, 'isActive')
    || typeof body.isActive !== 'boolean'
  ) {
    return { error: 'Provide a category name and active status.' }
  }
  const name = parseCategoryName(body.name)
  return name
    ? { value: { name, isActive: body.isActive } }
    : { error: 'Category names must be between 1 and 40 characters.' }
}

export {
  parseCreateAdminCategoryBody,
  parseUpdateAdminCategoryBody,
}
