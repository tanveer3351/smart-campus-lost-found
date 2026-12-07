import { RouterProvider } from 'react-router-dom'
import AuthProvider from './context/AuthProvider.jsx'
import router from './routes/index.jsx'

function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}

export default App
