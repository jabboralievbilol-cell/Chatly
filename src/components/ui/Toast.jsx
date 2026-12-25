import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import Avatar from './Avatar'
import { cn, uid } from '../../lib/utils'

const ToastContext = createContext(null)

const ICONS = {
  success: { icon: CircleCheck, className: 'bg-emerald-500/15 text-emerald-500' },
  error: { icon: CircleAlert, className: 'bg-danger/15 text-danger' },
  info: { icon: Info, className: 'bg-accent/15 text-link' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef({})

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current[id])
    delete timers.current[id]
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (t) => {
      const id = uid('t')
      setToasts((list) => [...list.slice(-3), { id, ...t }])
      timers.current[id] = setTimeout(() => dismiss(id), t.duration ?? (t.type === 'message' ? 5000 : 3200))
      return id
    },
    [dismiss],
  )

  const api = useMemo(() => {
    const fn = (opts) => push({ type: 'info', ...opts })
    fn.success = (title, description) => push({ type: 'success', title, description })
    fn.error = (title, description) => push({ type: 'error', title, description })
    fn.info = (title, description) => push({ type: 'info', title, description })
    fn.message = ({ title, body, avatar, onClick }) => push({ type: 'message', title, description: body, avatar, onClick })
    return fn
  }, [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-3 top-3 z-[100] flex flex-col items-center gap-2">
          {toasts.map((t) => {
            const meta = ICONS[t.type]
            const clickable = typeof t.onClick === 'function'
            return (
              <div
                key={t.id}
                role="status"
                onClick={() => {
                  if (clickable) {
                    t.onClick()
                    dismiss(t.id)
                  }
                }}
                className={cn(
                  'pointer-events-auto flex w-full animate-toast-in items-start gap-3 rounded-2xl border border-line bg-elevated/95 p-3 pr-2 shadow-2xl shadow-black/15 backdrop-blur-md sm:w-[360px]',
                  clickable && 'cursor-pointer transition-colors hover:bg-hover',
                )}
              >
                {t.type === 'message' ? (
                  <Avatar src={t.avatar} name={t.title} size={40} />
                ) : (
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', meta.className)}>
                    <meta.icon className="size-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1 py-0.5">
                  <p className="truncate text-sm font-semibold">{t.title}</p>
                  {t.description && <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{t.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    dismiss(t.id)
                  }}
                  className="grid size-7 shrink-0 place-items-center rounded-full text-subtle transition-colors hover:bg-hover hover:text-fg"
                  aria-label="Yopish"
                  title="Yopish"
                >
                  <X className="size-4" />
                </button>
              </div>
            )
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
