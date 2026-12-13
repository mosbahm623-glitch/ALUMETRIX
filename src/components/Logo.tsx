/** The EGYsmart mark: a door with a window in front of it, over a swoosh. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo-mark">
      <path d="M16 6 L40 6 L37 50 L18 52 Z" fill="none" stroke="var(--brand-teal)" strokeWidth="3.5" />
      <path d="M21 11 L35 11 L34 22 L22 23 Z" fill="var(--brand-red)" />
      <circle cx="20.5" cy="32" r="1.4" fill="var(--brand-red)" />
      <path d="M25 22 L47 16 L51 52 L27 54 Z" fill="var(--brand-teal)" />
      <path d="M28.5 25 L35.5 23.3 L36.3 37 L29 37.6 Z" fill="var(--brand-red)" />
      <path d="M37.8 22.8 L44.6 21.2 L46 36.4 L38.6 36.9 Z" fill="var(--brand-red)" />
      <path d="M29.2 40 L36.4 39.4 L37 50.4 L29.8 50.8 Z" fill="var(--brand-red)" />
      <path d="M38.8 39.2 L46.3 38.7 L47.4 49.9 L39.4 50.3 Z" fill="var(--brand-red)" />
      <path d="M6 60 Q32 52 60 57 Q32 55 6 60 Z" fill="var(--brand-teal)" />
    </svg>
  )
}

/** The name as written on the sign: EGY in teal, smart in red, with the tagline under it. */
export function Logo({ tagline = false }: { tagline?: boolean }) {
  return (
    <span className="logo" dir="ltr">
      <span className="logo-name">
        <span className="logo-egy">EGY</span>
        <span className="logo-smart">smart</span>
      </span>
      {tagline && <span className="logo-tagline">Engineering Solutions For Metals</span>}
    </span>
  )
}
