import { Link, NavLink } from 'react-router-dom'
import { LogOut, Moon, Sun } from 'lucide-react'
import { NAV_ITEMS } from './nav'
import { LogoMark } from '../ui/Logo'
import Avatar from '../ui/Avatar'
import { useChat } from '../../store/chat'
import { useAuth } from '../../store/auth'
import { useSettings } from '../../store/settings'
import { useConfirm } from '../ui/Confirm'
import { cn } from '../../lib/utils'

function Tooltip({ children }) {
  return (
    <span className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 rounded-lg bg-fg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-app opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100">
      {children}
    </span>
  )
}

const railBtn = 'group relative grid size-12 place-items-center rounded-2xl transition-all duration-150'

/** Kompyuter/planshet uchun chap tomondagi navigatsiya paneli */
export default function NavRail() {
  const { totalUnread, me } = useChat()
  const { logout } = useAuth()
  const { resolvedTheme, toggleTheme } = useSettings()
  const confirm = useConfirm()

  const onLogout = async () => {
    const ok = await confirm({ title: 'Hisobdan chiqish', message: 'Haqiqatan ham Chatly’dan chiqmoqchimisiz?', confirmText: 'Chiqish', danger: true, icon: LogOut })
    if (ok) logout()
  }

  return (
    <aside className="relative z-20 hidden w-[76px] shrink-0 flex-col items-center border-r border-line bg-panel py-4 md:flex">
      <Link to="/chats" aria-label="Chatly" title="Chatly" className="transition-transform hover:scale-105">
        <LogoMark size={44} />
      </Link>

      <nav className="mt-8 flex flex-1 flex-col items-center gap-2">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-label={item.label}
            className={({ isActive }) => cn(railBtn, isActive ? 'bg-accent/15 text-link' : 'text-muted hover:bg-hover hover:text-fg')}
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute -left-[14px] h-6 w-1 rounded-r-full bg-accent" />}
                <item.icon className="size-[22px]" />
                {item.badge === 'unread' && totalUnread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent ring-2 ring-panel">
                    {totalUnread > 99 ? '99+' : totalUnread}
                  </span>
                )}
                <Tooltip>{item.label}</Tooltip>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="flex flex-col items-center gap-2">
        <button type="button" onClick={toggleTheme} className={cn(railBtn, 'text-muted hover:bg-hover hover:text-fg')} aria-label="Mavzuni almashtirish">
          {resolvedTheme === 'dark' ? <Sun className="size-[21px]" /> : <Moon className="size-[21px]" />}
          <Tooltip>{resolvedTheme === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘i rejim'}</Tooltip>
        </button>
        <button type="button" onClick={onLogout} className={cn(railBtn, 'text-muted hover:bg-danger/10 hover:text-danger')} aria-label="Chiqish">
          <LogOut className="size-[21px]" />
          <Tooltip>Chiqish</Tooltip>
        </button>
        <NavLink
          to="/profile"
          aria-label="Profil"
          className={({ isActive }) => cn('group relative mt-1 rounded-full p-0.5 ring-2 transition-all', isActive ? 'ring-accent' : 'ring-transparent hover:ring-line')}
        >
          <Avatar src={me.avatar} name={me.name} size={42} online />
          <Tooltip>Profil</Tooltip>
        </NavLink>
      </div>
    </aside>
  )
}
