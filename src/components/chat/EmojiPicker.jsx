import { useEffect, useRef, useState } from 'react'
import { Clock, Hand, Hash, Heart, Leaf, Lightbulb, Pizza, Plane, Smile, Trophy } from 'lucide-react'
import { EMOJI_CATEGORIES } from '../../lib/emojis'
import { cn } from '../../lib/utils'

const ICONS = {
  recent: Clock,
  smileys: Smile,
  people: Hand,
  hearts: Heart,
  nature: Leaf,
  food: Pizza,
  activity: Trophy,
  travel: Plane,
  objects: Lightbulb,
  symbols: Hash,
}

/** Emoji tanlash paneli (kategoriyalar + yaqinda ishlatilganlar) */
export default function EmojiPicker({ onSelect, onClose, recent = [], ignoreRef }) {
  const ref = useRef(null)
  const scrollRef = useRef(null)
  const [cats] = useState(() => [
    ...(recent.length ? [{ id: 'recent', label: 'Yaqinda ishlatilgan', emojis: recent }] : []),
    ...EMOJI_CATEGORIES,
  ])
  const [active, setActive] = useState(cats[0].id)

  useEffect(() => {
    const onDown = (e) => {
      if (ref.current?.contains(e.target) || ignoreRef?.current?.contains(e.target)) return
      onClose()
    }
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose, ignoreRef])

  const jump = (id) => {
    const el = scrollRef.current?.querySelector(`[data-cat="${id}"]`)
    if (el) scrollRef.current.scrollTo({ top: el.offsetTop - 2, behavior: 'smooth' })
    setActive(id)
  }

  const onScroll = () => {
    const box = scrollRef.current
    if (!box) return
    let current = cats[0].id
    for (const sec of box.querySelectorAll('[data-cat]')) {
      if (sec.offsetTop <= box.scrollTop + 12) current = sec.dataset.cat
    }
    setActive(current)
  }

  return (
    <div
      ref={ref}
      className="absolute right-2 bottom-full z-30 mb-2 flex h-[380px] w-[min(360px,calc(100vw-16px))] origin-bottom-right animate-scale-in flex-col overflow-hidden rounded-3xl border border-line bg-elevated shadow-2xl shadow-black/25 sm:right-4"
    >
      <div ref={scrollRef} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto px-2">
        {cats.map((c) => (
          <section key={c.id} data-cat={c.id}>
            <p className="sticky top-0 z-10 bg-elevated/95 px-2 pt-2.5 pb-1.5 text-[11px] font-bold tracking-wider text-subtle uppercase backdrop-blur">
              {c.label}
            </p>
            <div className="grid grid-cols-8 gap-0.5 pb-2">
              {c.emojis.map((e, i) => (
                <button
                  key={`${e}-${i}`}
                  type="button"
                  onClick={() => onSelect(e)}
                  className="grid aspect-square place-items-center rounded-xl text-[25px] leading-none transition-transform duration-100 hover:scale-115 hover:bg-hover active:scale-95"
                >
                  {e}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="flex shrink-0 justify-between gap-0.5 border-t border-line px-1.5 py-1.5">
        {cats.map((c) => {
          const Icon = ICONS[c.id] ?? Smile
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => jump(c.id)}
              title={c.label}
              aria-label={c.label}
              className={cn(
                'grid size-8 place-items-center rounded-xl transition-colors',
                active === c.id ? 'bg-accent/15 text-link' : 'text-subtle hover:bg-hover hover:text-fg',
              )}
            >
              <Icon className="size-[17px]" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
