import { useEffect } from 'react'

function useDashboardPageMetadata(title, bodyClassNames) {
  const bodyClasses = bodyClassNames.join(' ')

  useEffect(() => {
    const classes = bodyClasses.split(' ').filter(Boolean)
    const classesToRemove = classes.filter(
      (className) => !document.body.classList.contains(className),
    )
    const previousTitle = document.title

    document.body.classList.add(...classes)
    document.title = title

    return () => {
      document.title = previousTitle
      document.body.classList.remove(...classesToRemove)
    }
  }, [bodyClasses, title])
}

export default useDashboardPageMetadata
