import { NavLink } from 'react-router-dom'
import { NAV_ITEMS } from './nav'
import { useChat } from '../../store/chat'
import { cn } from '../../lib/utils'

/** Telefon uchun pastki navigatsiya */
export default function BottomNav() {
  const { totalUnread } = useChat()
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-panel/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn('flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-semibold transition-colors', isActive ? 'text-link' : 'text-muted')
          }
        >
          {({ isActive }) => (
            <>
              <span className={cn('relative grid h-8 w-14 place-items-center rounded-full transition-colors duration-200', isActive && 'bg-accent/15')}>
                <item.icon className="size-[21px]" />
                {item.badge === 'unread' && totalUnread > 0 && (
                  <span className="absolute -top-1 right-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent ring-2 ring-panel">
                    {totalUnread > 99 ? '99+' : totalUnread}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate px-1">{item.short}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
