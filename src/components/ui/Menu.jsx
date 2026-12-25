import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { clamp, cn } from '../../lib/utils'

/**
 * Qalqib chiquvchi menyu (portal + fixed). Tugma (anchorRef) yoki nuqta (point: {x,y}) ga bog‘lanadi.
 * items: [{ label, icon, onClick, danger, disabled, hidden, hint } | { divider: true }]
 */
export function Menu({ open, onClose, anchorRef, point, items = [], header, align = 'end', minWidth = 216 }) {
  const ref = useRef(null)
  const [pos, setPos] = useState(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useLayoutEffect(() => {
    if (!open) {
      setPos(null)
      return
    }
    const el = ref.current
    if (!el) return
    const mw = el.offsetWidth
    const mh = el.offsetHeight
    const vw = window.innerWidth
    const vh = window.innerHeight
    let x
    let y
    if (point) {
      x = point.x
      y = point.y
      if (x + mw > vw - 8) x -= mw
      if (y + mh > vh - 8) y -= mh
    } else if (anchorRef?.current) {
      const r = anchorRef.current.getBoundingClientRect()
      x = align === 'end' ? r.right - mw : r.left
      y = r.bottom + 6
      if (y + mh > vh - 8) y = r.top - mh - 6
    } else {
      x = (vw - mw) / 2
      y = (vh - mh) / 2
    }
    setPos({ x: clamp(x, 8, Math.max(8, vw - mw - 8)), y: clamp(y, 8, Math.max(8, vh - mh - 8)) })
  }, [open, point, anchorRef, align])

  useEffect(() => {
    if (!open) return
    const close = () => onCloseRef.current?.()
    const onDown = (e) => {
      if (ref.current?.contains(e.target) || anchorRef?.current?.contains(e.target)) return
      close()
    }
    const onKey = (e) => e.key === 'Escape' && close()
    const onScroll = (e) => {
      if (ref.current?.contains(e.target)) return
      close()
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open, anchorRef])

  if (!open) return null

  const visible = items.filter((i) => i && !i.hidden)

  return createPortal(
    <div
      ref={ref}
      role="menu"
      className="fixed z-[70] animate-scale-in rounded-2xl border border-line bg-elevated p-1.5 shadow-2xl shadow-black/25"
      style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999, minWidth, visibility: pos ? 'visible' : 'hidden' }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {header}
      {visible.map((item, i) =>
        item.divider ? (
          <div key={`d${i}`} className="mx-2 my-1 h-px bg-line" />
        ) : (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onCloseRef.current?.()
              item.onClick?.()
            }}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors disabled:opacity-40',
              item.danger ? 'text-danger hover:bg-danger/10' : 'text-fg hover:bg-hover',
            )}
          >
            {item.icon && <item.icon className={cn('size-[18px] shrink-0', !item.danger && 'text-muted')} />}
            <span className="flex-1 whitespace-nowrap">{item.label}</span>
            {item.hint && <span className="text-xs text-subtle">{item.hint}</span>}
          </button>
        ),
      )}
    </div>,
    document.body,
  )
}

/** Tugma bosilganda ochiladigan menyu */
export function Dropdown({ items, header, align = 'end', trigger, minWidth }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  return (
    <>
      {trigger({ ref, open, toggle: () => setOpen((o) => !o) })}
      <Menu open={open} onClose={() => setOpen(false)} anchorRef={ref} items={items} header={header} align={align} minWidth={minWidth} />
    </>
  )
}
