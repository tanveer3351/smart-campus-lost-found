import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Footer from './Footer.jsx'
import Header from './Header.jsx'

function PublicLayout() {
  const { hash, pathname } = useLocation()

  useEffect(() => {
    if (!hash) {
      return undefined
    }

    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (target) {
        target.scrollIntoView()
      }
    })

    return () => window.cancelAnimationFrame(frame)
  }, [hash, pathname])

  return (
    <div className="public-layout">
      <Header />
      <main className="public-layout__content">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

export default PublicLayout
