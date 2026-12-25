import { useMemo, useState } from 'react'
import { SearchX } from 'lucide-react'
import Avatar from '../ui/Avatar'
import { CheckCircle } from '../ui/Controls'
import { SearchInput } from '../ui/Input'
import { useUserSearch } from '../people/PeopleSearch'
import { cn, formatLastSeen, normalize } from '../../lib/utils'

/**
 * Odamlarni belgilash ro‘yxati (guruh yaratish / a’zo qo‘shish uchun): kontaktlar + qidiruvda topilgan boshqalar.
 * `exclude` — allaqachon guruhda bo‘lganlar.
 */
export default function ContactPickList({ contacts, selected, onToggle, exclude = [], emptyText = 'Hali kontaktlar yo‘q. Odamni username bo‘yicha qidiring.' }) {
  const [query, setQuery] = useState('')
  const q = normalize(query)
  const search = useUserSearch(query)
  const list = useMemo(
    () =>
      [...contacts]
        .sort((a, b) => a.name.localeCompare(b.name))
        .filter((c) => !q || normalize(c.name).includes(q) || normalize(c.username).includes(q)),
    [contacts, q],
  )
  const others = search.users.filter((u) => !u.isContact && !exclude.includes(u.id))
  const shown = [...list, ...others]

  return (
    <div>
      <SearchInput value={query} onChange={setQuery} placeholder="Ism yoki @username..." className="mb-3" />
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted">
          <SearchX className="size-8 text-subtle" />
          {search.loading ? 'Qidirilmoqda…' : q ? (search.error ?? 'Hech kim topilmadi') : emptyText}
        </div>
      ) : (
        <div className="-mx-2 space-y-0.5">
          {shown.map((c) => {
            const checked = selected.includes(c.id)
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onToggle(c.id)}
                className={cn('flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors', checked ? 'bg-accent/10' : 'hover:bg-hover')}
              >
                <Avatar src={c.avatar} name={c.name} size={44} online={c.online} dotClassName="ring-elevated" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className={cn('truncate text-[13px]', c.online ? 'text-link' : 'text-muted')}>
                    {c.online ? 'online' : `oxirgi marta ${formatLastSeen(c.lastSeen)}`}
                  </p>
                </div>
                <CheckCircle checked={checked} />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
