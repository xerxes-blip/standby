import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { registerSelfHost, splitHost } from './engine'
import './index.css'

// The site rates its own address as official (any other free-hosted site still gets the free-hosting rule).
registerSelfHost(splitHost(location.hostname).registrable)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
