import { useMemo, useState } from 'react'
import { Phone, SearchX, Video } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { SearchInput } from '../ui/Input'
import { IconButton } from '../ui/Button'
import Avatar from '../ui/Avatar'
import { useChat } from '../../store/chat'
import { useCall } from '../../store/call'
import { cn, formatLastSeen, normalize } from '../../lib/utils'

export default function QuickCallModal({ onClose }) {
  const { contacts, openPrivateChat } = useChat()
  const { startCall } = useCall()
  const [query, setQuery] = useState('')
  const q = normalize(query)

  const list = useMemo(
    () =>
      [...contacts]
        .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name))
        .filter((c) => !q || normalize(c.name).includes(q) || normalize(c.username).includes(q)),
    [contacts, q],
  )

  const call = async (id, video) => {
    onClose()
    startCall(await openPrivateChat(id), video)
  }

  return (
    <Modal open onClose={onClose} title="Yangi qo‘ng‘iroq" description="Kontaktni tanlang">
      <SearchInput value={query} onChange={setQuery} placeholder="Kontaktlarni qidirish..." autoFocus className="mb-3" />
      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted">
          <SearchX className="size-8 text-subtle" />
          Hech kim topilmadi
        </div>
      ) : (
        <div className="-mx-2 space-y-0.5">
          {list.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-hover">
              <Avatar src={c.avatar} name={c.name} size={44} online={c.online} dotClassName="ring-elevated" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.name}</p>
                <p className={cn('truncate text-[13px]', c.online ? 'text-link' : 'text-muted')}>
                  {c.online ? 'online' : `oxirgi marta ${formatLastSeen(c.lastSeen)}`}
                </p>
              </div>
              <IconButton icon={Phone} label="Audio qo‘ng‘iroq" onClick={() => call(c.id, false)} className="text-link" />
              <IconButton icon={Video} label="Video qo‘ng‘iroq" onClick={() => call(c.id, true)} className="text-link" />
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
