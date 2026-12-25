import { memo } from 'react'
import { resolveAvatar } from '../../lib/avatar'
import { cn, hashString, initials } from '../../lib/utils'

const FALLBACK = [
  ['#60a5fa', '#6366f1'],
  ['#f472b6', '#e11d48'],
  ['#34d399', '#059669'],
  ['#fbbf24', '#f97316'],
  ['#a78bfa', '#7c3aed'],
  ['#22d3ee', '#0891b2'],
]

/**
 * Avatar: fotosurat, yuklangan rasm, guruh ikonkasi yoki bosh harflar.
 * `online` — yashil nuqta ko‘rsatadi.
 */
function Avatar({ src, name = '', size = 44, online = false, className, dotClassName = 'ring-panel', square = false, style }) {
  const a = resolveAvatar(src)
  const shape = square ? 'rounded-[30%]' : 'rounded-full'
  const dot = Math.max(10, Math.round(size * 0.26))

  let inner
  if (a.kind === 'img') {
    inner = <img src={a.src} alt={name} draggable={false} className="size-full object-cover" />
  } else if (a.kind === 'gradient') {
    inner = (
      <div
        className="grid size-full place-items-center"
        style={{ background: `linear-gradient(135deg, ${a.colors[0]}, ${a.colors[1]})` }}
      >
        <a.icon className="text-white" style={{ width: size * 0.46, height: size * 0.46 }} aria-hidden="true" />
      </div>
    )
  } else {
    const [c1, c2] = FALLBACK[hashString(name) % FALLBACK.length]
    inner = (
      <div
        className="grid size-full place-items-center font-bold text-white"
        style={{ background: `linear-gradient(135deg, ${c1}, ${c2})`, fontSize: size * 0.36 }}
      >
        {initials(name)}
      </div>
    )
  }

  return (
    <div className={cn('relative shrink-0 select-none', className)} style={{ width: size, height: size, ...style }}>
      <div className={cn('size-full overflow-hidden', shape)}>{inner}</div>
      {online && (
        <span
          className={cn('absolute right-0 bottom-0 rounded-full bg-online ring-[2.5px]', dotClassName)}
          style={{ width: dot, height: dot }}
        />
      )}
    </div>
  )
}

export default memo(Avatar)
