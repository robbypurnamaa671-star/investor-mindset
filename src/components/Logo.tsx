/** App mark: a head drawn in contour lines. Same artwork as the launcher icon, without the app name. */
export function Logo({ size = 48, className }: { size?: number; className?: string }) {
  return <img src="./logo.webp" width={size} height={size} className={className} alt="" draggable={false} />
}
