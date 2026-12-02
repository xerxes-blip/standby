import { Link, NavLink } from 'react-router-dom'
import { Logo } from './Logo'

export function Nav() {
  const cls = ({ isActive }: { isActive: boolean }) => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'text-snow underline decoration-2 underline-offset-[10px]' : 'text-fog hover:text-snow'}`
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6" aria-label="Main">
        <Link to="/" aria-label="STANDBY home">
          <Logo />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <NavLink to="/" end className={cls}>
            <span className="hidden sm:inline">Home</span>
            <span className="sm:hidden">Home</span>
          </NavLink>
          <NavLink to="/tapeout" className={({ isActive }) => `hidden rounded-lg px-3 py-2 text-sm font-medium sm:inline ${isActive ? 'text-snow underline decoration-2 underline-offset-[10px]' : 'text-fog hover:text-snow'}`}>On-chain</NavLink>
          <Link to="/?s=pricing" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-fog hover:text-snow sm:inline">Pricing</Link>
          <Link to="/?s=early-access" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-fog hover:text-snow md:inline">Early access</Link>
          <Link to="/scan/link" className="btn-primary ml-1 !py-2">Open scanner</Link>
        </div>
      </nav>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="theme-inverse py-12 text-sm text-fog">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="text-fog">MVP preview</span>
        </div>
        <p className="max-w-md text-fog">
          STANDBY reduces risk; it can't promise complete protection. All checks run on your device. Nothing you paste or drop here is uploaded.
        </p>
        <Link to="/admin" className="text-fog hover:text-snow">Research admin</Link>
      </div>
    </footer>
  )
}
