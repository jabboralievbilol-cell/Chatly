import { forwardRef, useId, useState } from 'react'
import { Eye, EyeOff, Search, X } from 'lucide-react'
import { cn } from '../../lib/utils'

function Field({ label, htmlFor, error, hint, counter, children, className }) {
  return (
    <div className={className}>
      {(label || counter) && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={htmlFor} className="text-[13px] font-semibold text-muted">
              {label}
            </label>
          )}
          {counter}
        </div>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-subtle">{hint}</p>
      ) : null}
    </div>
  )
}

const boxClass = (error) =>
  cn(
    'flex items-center gap-2.5 rounded-xl border bg-surface px-3.5 transition-[border-color,box-shadow] duration-150',
    'focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15',
    error ? 'border-danger' : 'border-line',
  )

export const Input = forwardRef(function Input({ label, icon: Icon, error, hint, right, prefix, className, inputClassName, id, ...props }, ref) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <Field label={label} htmlFor={inputId} error={error} hint={hint} className={className}>
      <div className={cn(boxClass(error), 'h-12')}>
        {Icon && <Icon className="size-[18px] shrink-0 text-subtle" />}
        {prefix && <span className="-mr-1.5 text-[15px] text-subtle">{prefix}</span>}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={!!error}
          className={cn('min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none', inputClassName)}
          {...props}
        />
        {right}
      </div>
    </Field>
  )
})

export const PasswordInput = forwardRef(function PasswordInput(props, ref) {
  const [show, setShow] = useState(false)
  return (
    <Input
      ref={ref}
      type={show ? 'text' : 'password'}
      right={
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="-mr-1 grid size-8 place-items-center rounded-lg text-subtle transition-colors hover:bg-hover hover:text-fg"
          aria-label={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
          title={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
        >
          {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      }
      {...props}
    />
  )
})

export const Textarea = forwardRef(function Textarea({ label, error, hint, maxLength, value = '', className, id, rows = 3, ...props }, ref) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <Field
      label={label}
      htmlFor={inputId}
      error={error}
      hint={hint}
      className={className}
      counter={
        maxLength ? (
          <span className={cn('text-xs tabular-nums', value.length > maxLength * 0.9 ? 'text-danger' : 'text-subtle')}>
            {value.length}/{maxLength}
          </span>
        ) : null
      }
    >
      <div className={cn(boxClass(error), 'py-2.5')}>
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          value={value}
          maxLength={maxLength}
          className="min-w-0 flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-fg outline-none"
          {...props}
        />
      </div>
    </Field>
  )
})

export function SearchInput({ value, onChange, placeholder = 'Qidirish...', className, autoFocus }) {
  return (
    <div
      className={cn(
        'flex h-11 items-center gap-2.5 rounded-xl border border-transparent bg-surface px-3.5 transition-[border-color,box-shadow]',
        'focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15',
        className,
      )}
    >
      <Search className="size-[18px] shrink-0 text-subtle" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onChange('')}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="min-w-0 flex-1 bg-transparent text-sm text-fg outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="grid size-6 place-items-center rounded-full bg-hover text-muted transition-colors hover:text-fg"
          aria-label="Tozalash"
          title="Tozalash"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}
