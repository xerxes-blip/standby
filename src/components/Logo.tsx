export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none" stroke="currentColor">
      <path d="M32 6 11 14.5v15C11 43 20 53.5 32 57c12-3.5 21-14 21-27.5v-15L32 6Z" strokeWidth="4" strokeLinejoin="round" />
      <path d="M32 21v11" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M24.3 26.5a11 11 0 1 0 15.4 0" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="text-lg font-bold tracking-[0.2em]">STANDBY</span>
    </span>
  )
}
