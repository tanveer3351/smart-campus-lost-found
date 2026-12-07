const RETIRED_STORAGE_KEY = 'smartCampusValuableItems:IT65858595'

function clearRetiredValuableItemData(browserWindow) {
  try {
    browserWindow.localStorage.removeItem(RETIRED_STORAGE_KEY)
    return true
  } catch (error) {
    console.warn('Could not clear retired Valuable Items browser data.', error)
    return false
  }
}

export default clearRetiredValuableItemData
