import { forwardRef } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '../../lib/utils'

const VARIANTS = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover shadow-md shadow-accent/20',
  secondary: 'bg-surface text-fg hover:bg-hover border border-line',
  ghost: 'text-fg hover:bg-hover',
  soft: 'bg-accent/12 text-link hover:bg-accent/20',
  danger: 'bg-danger text-white hover:bg-red-600 shadow-md shadow-red-500/20',
  'danger-soft': 'bg-danger/10 text-danger hover:bg-danger/15',
}

const SIZES = {
  sm: 'h-9 px-3 text-[13px] gap-1.5 rounded-xl',
  md: 'h-11 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-2xl',
}

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', icon: Icon, iconRight: IconRight, loading = false, block = false, className, children, disabled, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center font-semibold whitespace-nowrap transition-all duration-150 select-none active:scale-[0.98]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        block ? 'w-full min-w-0' : 'shrink-0',
        className,
      )}
      {...props}
    >
      {loading ? <LoaderCircle className="size-[18px] animate-spin" /> : Icon && <Icon className="size-[18px] shrink-0" />}
      {children}
      {IconRight && !loading && <IconRight className="size-[18px] shrink-0" />}
    </button>
  )
})

const ICON_SIZES = { sm: 'size-8', md: 'size-10', lg: 'size-12' }
const GLYPH_SIZES = { sm: 'size-4', md: 'size-[19px]', lg: 'size-[22px]' }

export const IconButton = forwardRef(function IconButton(
  { icon: Icon, label, size = 'md', variant = 'ghost', active = false, className, children, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'relative inline-grid shrink-0 place-items-center rounded-full transition-colors duration-150 disabled:opacity-40',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        ICON_SIZES[size],
        variant === 'ghost' && (active ? 'bg-accent/15 text-link' : 'text-muted hover:bg-hover hover:text-fg'),
        variant === 'surface' && 'border border-line bg-surface text-fg hover:bg-hover',
        variant === 'primary' && 'bg-accent text-on-accent shadow-md shadow-accent/25 hover:bg-accent-hover',
        variant === 'danger' && 'text-danger hover:bg-danger/10',
        className,
      )}
      {...props}
    >
      <Icon className={GLYPH_SIZES[size]} />
      {children}
    </button>
  )
})
