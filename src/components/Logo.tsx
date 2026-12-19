/** App mark: three ascending bars on deep forest with a muted-gold point above. */
export function Logo({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 108 108" className={className} aria-hidden="true">
      <rect width="108" height="108" rx="26" fill="#173B32" />
      <rect x="29" y="58" width="12" height="22" rx="6" fill="#F5F5F0" opacity="0.72" />
      <rect x="48" y="46" width="12" height="34" rx="6" fill="#F5F5F0" opacity="0.86" />
      <rect x="67" y="34" width="12" height="46" rx="6" fill="#F5F5F0" />
      <circle cx="73" cy="22" r="6" fill="#C5A46D" />
    </svg>
  )
}
