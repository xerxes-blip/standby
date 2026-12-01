import { Navigate, Route, Routes } from 'react-router-dom'
import { Footer, Nav } from './components/Nav'
import Admin from './pages/Admin'
import Landing from './pages/Landing'
import Scan from './pages/Scan'
import Tapeout from './pages/Tapeout'

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-teal focus:px-3 focus:py-2 focus:text-ink">Skip to content</a>
      <Nav />
      <div id="main" className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/scan" element={<Navigate to="/scan/link" replace />} />
          <Route path="/scan/:tab" element={<Scan />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/tapeout" element={<Tapeout />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Footer />
    </div>
  )
}
