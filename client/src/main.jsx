import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../../css/style3.css'
import './styles/shared-layout.css'
import App from './App.jsx'
import './styles/design-tokens.css'
import clearRetiredValuableItemData from './utils/clearRetiredValuableItemData.js'

clearRetiredValuableItemData(window)
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
