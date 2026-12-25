import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'

// Ochiq modallar steki — Esc faqat eng ustidagi modalni yopadi
const stack = []

const SIZES = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-2xl',
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md', hideClose = false, className, bodyClassName }) {
  const idRef = useRef(Symbol('modal'))
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const id = idRef.current
    stack.push(id)
    const onKey = (e) => {
      if (e.key === 'Escape' && stack[stack.length - 1] === id) {
        e.stopPropagation()
        onCloseRef.current?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      const i = stack.lastIndexOf(id)
      if (i >= 0) stack.splice(i, 1)
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-black/55 backdrop-blur-[3px]" onClick={() => onCloseRef.current?.()} />
      <div
        className={cn(
          'relative flex max-h-[92dvh] w-full animate-slide-up flex-col overflow-hidden rounded-t-[28px] border border-line bg-elevated shadow-2xl shadow-black/30 sm:animate-scale-in sm:rounded-[28px]',
          SIZES[size],
          className,
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" />
        {(title || !hideClose) && (
          <div className="flex shrink-0 items-start gap-3 px-5 pt-4 pb-3 sm:pt-5">
            <div className="min-w-0 flex-1">
              {title && <h2 className="text-lg font-bold tracking-tight">{title}</h2>}
              {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
            </div>
            {!hideClose && (
              <button
                type="button"
                onClick={() => onCloseRef.current?.()}
                className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-hover hover:text-fg"
                aria-label="Yopish"
                title="Yopish"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        )}
        <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 pb-5', bodyClassName)}>{children}</div>
        {footer && <div className="flex shrink-0 gap-2.5 border-t border-line px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
