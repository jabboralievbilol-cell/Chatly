import { useMemo, useState } from 'react'
import { ChevronRight, UserPlus, UsersRound } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { SearchInput } from '../ui/Input'
import Avatar from '../ui/Avatar'
import { useChat } from '../../store/chat'
import { useLayout } from '../layout/AppLayout'
import { PeopleResults, useUserSearch } from '../people/PeopleSearch'
import { cn, formatLastSeen, normalize } from '../../lib/utils'

export default function NewChatModal({ onClose }) {
  const { contacts, goToChat } = useChat()
  const { openModal } = useLayout()
  const [query, setQuery] = useState('')
  const q = normalize(query)

  const list = useMemo(
    () =>
      [...contacts]
        .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name))
        .filter((c) => !q || normalize(c.name).includes(q) || normalize(c.username).includes(q)),
    [contacts, q],
  )

  // Kontaktlarda yo‘q odamlarni ham username orqali topish mumkin
  const search = useUserSearch(query)
  const others = { ...search, users: search.users.filter((u) => !u.isContact) }

  const start = (id) => {
    onClose()
    goToChat(id)
  }

  const actions = [
    { label: 'Yangi guruh', desc: 'Bir nechta kontakt bilan suhbat', icon: UsersRound, onClick: () => openModal('createGroup') },
    { label: 'Yangi kontakt', desc: 'Username yoki ism bo‘yicha topish', icon: UserPlus, onClick: () => openModal('contact') },
  ]

  return (
    <Modal open onClose={onClose} title="Yangi chat" description="Kim bilan suhbatlashmoqchisiz?">
      <SearchInput value={query} onChange={setQuery} placeholder="Ism yoki username..." autoFocus className="mb-3" />

      {!q && (
        <div className="-mx-2 mb-3 space-y-0.5">
          {actions.map((a) => (
            <button key={a.label} type="button" onClick={a.onClick} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-hover">
              <span className="grid size-11 place-items-center rounded-full bg-accent/15 text-link">
                <a.icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{a.label}</p>
                <p className="text-[13px] text-muted">{a.desc}</p>
              </div>
              <ChevronRight className="size-5 text-subtle" />
            </button>
          ))}
        </div>
      )}

      {(list.length > 0 || !q) && <p className="mb-1 px-1 text-xs font-bold tracking-wider text-subtle uppercase">Kontaktlar · {list.length}</p>}
      {list.length === 0 ? (
        !q && <p className="px-1 py-6 text-center text-sm text-muted">Hali kontaktlar yo‘q. Do‘stingizni username bo‘yicha qidiring.</p>
      ) : (
        <div className="-mx-2 space-y-0.5">
          {list.map((c) => (
            <button key={c.id} type="button" onClick={() => start(c.id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-hover">
              <Avatar src={c.avatar} name={c.name} size={44} online={c.online} dotClassName="ring-elevated" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.name}</p>
                <p className={cn('truncate text-[13px]', c.online ? 'text-link' : 'text-muted')}>
                  {c.online ? 'online' : `oxirgi marta ${formatLastSeen(c.lastSeen)}`}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {search.active && (others.users.length > 0 || search.loading || !list.length) && (
        <>
          <p className="mt-4 mb-1 px-1 text-xs font-bold tracking-wider text-subtle uppercase">Boshqa foydalanuvchilar</p>
          <PeopleResults search={others} onSelect={(u) => start(u.id)} />
        </>
      )}
    </Modal>
  )
}
