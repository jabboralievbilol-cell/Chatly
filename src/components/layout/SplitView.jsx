import { Link } from 'react-router-dom'
import Avatar from '../ui/Avatar'
import { useChat } from '../../store/chat'
import { useSettings } from '../../store/settings'
import { wallpaperClass } from '../../lib/theme'
import { cn } from '../../lib/utils'

/**
 * Ikki panelli ko‘rinish: chapda ro‘yxat, o‘ngda tafsilot.
 * Telefonda bir vaqtda faqat bittasi ko‘rinadi.
 */
export function SplitView({ list, detail, showDetail }) {
  return (
    <>
      <section
        className={cn(
          'min-h-0 w-full shrink-0 flex-col border-line bg-panel md:flex md:w-[340px] md:border-r lg:w-[372px]',
          showDetail ? 'hidden' : 'flex',
        )}
      >
        {list}
      </section>
      <section className={cn('min-h-0 min-w-0 flex-1 flex-col', showDetail ? 'flex' : 'hidden md:flex')}>{detail}</section>
    </>
  )
}

/** Ro‘yxat paneli sarlavhasi (telefonda chapda profil avatari) */
export function PanelHeader({ title, subtitle, actions }) {
  const { me } = useChat()
  return (
    <div className="flex h-[68px] shrink-0 items-center gap-3 px-4">
      <Link to="/profile" className="md:hidden" aria-label="Profil">
        <Avatar src={me.avatar} name={me.name} size={38} />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[22px] leading-tight font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="truncate text-xs font-medium text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-0.5">{actions}</div>}
    </div>
  )
}

/** O‘ng panel uchun bo‘sh holat foni — Sozlamalarda tanlangan chat foni bilan */
export function DetailBackdrop({ children, className }) {
  const { settings } = useSettings()
  return <div className={cn('flex flex-1 items-center justify-center overflow-y-auto bg-chat', wallpaperClass(settings.wallpaper), className)}>{children}</div>
}
