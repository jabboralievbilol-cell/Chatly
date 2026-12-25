import { Check } from 'lucide-react'
import { cn } from '../../lib/utils'

export function Switch({ checked, onChange, disabled = false, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-40',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        checked ? 'bg-accent' : 'bg-subtle/40',
      )}
    >
      <span
        className={cn(
          'inline-block size-[22px] rounded-full bg-white shadow-md transition-transform duration-200',
          checked ? 'translate-x-[22px]' : 'translate-x-[2px]',
        )}
      />
    </button>
  )
}

export function Segmented({ value, onChange, options, className }) {
  return (
    <div className={cn('flex w-full gap-1 rounded-2xl border border-line bg-surface p-1', className)}>
      {options.map((o) => {
        const Icon = o.icon
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              'flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-[13px] font-semibold transition-all duration-150',
              active ? 'bg-accent text-on-accent shadow-sm' : 'text-muted hover:bg-hover hover:text-fg',
            )}
          >
            {Icon && <Icon className="size-4" />}
            <span className="truncate">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Chips({ value, onChange, options, className }) {
  return (
    <div className={cn('no-scrollbar flex gap-2 overflow-x-auto', className)}>
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              'flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors',
              active ? 'bg-accent text-on-accent' : 'bg-surface text-muted hover:bg-hover hover:text-fg',
            )}
          >
            {o.label}
            {o.count > 0 && (
              <span
                className={cn(
                  'grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10.5px] font-bold',
                  active ? 'bg-on-accent/15' : 'bg-accent/15 text-link',
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function CheckCircle({ checked }) {
  return (
    <span
      className={cn(
        'grid size-[22px] shrink-0 place-items-center rounded-full border-2 transition-all duration-150',
        checked ? 'scale-100 border-accent bg-accent text-on-accent' : 'border-subtle/60',
      )}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  )
}

export function Checkbox({ checked, onChange, children, className }) {
  return (
    <label className={cn('flex cursor-pointer items-center gap-2.5 text-sm select-none', className)}>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={cn(
          'grid size-5 shrink-0 place-items-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50',
          checked ? 'border-accent bg-accent text-on-accent' : 'border-subtle/60',
        )}
      >
        {checked && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <span>{children}</span>
    </label>
  )
}

export function Badge({ count, muted = false, className }) {
  if (!count) return null
  return (
    <span
      className={cn(
        'grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums',
        muted ? 'bg-subtle/40 text-fg' : 'bg-accent text-on-accent',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

export function TypingDots({ className }) {
  return (
    <span className={cn('inline-flex items-center gap-[3px]', className)}>
      <span className="typing-dot" />
      <span className="typing-dot" />
      <span className="typing-dot" />
    </span>
  )
}
