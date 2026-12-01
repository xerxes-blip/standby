export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M32 6 11 14.5v15C11 43 20 53.5 32 57c12-3.5 21-14 21-27.5v-15L32 6Z" fill="url(#lg)" stroke="#2ee6c5" strokeWidth="3" strokeLinejoin="round" />
      <path d="M32 21v11" stroke="#2ee6c5" strokeWidth="4" strokeLinecap="round" />
      <path d="M24.3 26.5a11 11 0 1 0 15.4 0" fill="none" stroke="#2ee6c5" strokeWidth="4" strokeLinecap="round" />
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2ee6c5" stopOpacity=".18" />
          <stop offset="1" stopColor="#2ee6c5" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="text-lg font-extrabold tracking-[0.18em]">STANDBY</span>
    </span>
  )
}
