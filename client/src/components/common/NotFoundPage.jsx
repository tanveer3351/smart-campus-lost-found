import { Link } from 'react-router-dom'

function NotFoundPage() {
  return (
    <main className="not-found-page">
      <h1>Page Not Found</h1>
      <p>The requested page does not exist.</p>
      <Link to="/">Return to Home</Link>
    </main>
  )
}

export default NotFoundPage
