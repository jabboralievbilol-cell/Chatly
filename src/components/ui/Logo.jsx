import { cn } from '../../lib/utils'

export function LogoMark({ size = 40, className }) {
  return (
    <div
      className={cn('relative grid shrink-0 place-items-center bg-linear-to-br from-accent to-[#7c6cf6] shadow-lg shadow-accent/25', className)}
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
    >
      <svg viewBox="0 0 64 64" width={size * 0.74} height={size * 0.74} aria-hidden="true">
        <path
          d="M32 13c-11.6 0-21 8.1-21 18.1 0 5.6 3 10.6 7.6 13.9L17 54.5l9.1-4.3c1.9.5 3.9.7 5.9.7 11.6 0 21-8.1 21-18S43.6 13 32 13Z"
          fill="#fff"
        />
        <circle cx="23.5" cy="31.5" r="3.2" style={{ fill: 'var(--c-accent)' }} />
        <circle cx="32" cy="31.5" r="3.2" style={{ fill: 'color-mix(in oklab, var(--c-accent), #7c6cf6)' }} />
        <circle cx="40.5" cy="31.5" r="3.2" fill="#7c6cf6" />
      </svg>
    </div>
  )
}

export function Logo({ size = 40, className, textClassName }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark size={size} />
      <span className={cn('text-xl font-extrabold tracking-tight', textClassName)}>Chatly</span>
    </div>
  )
}
