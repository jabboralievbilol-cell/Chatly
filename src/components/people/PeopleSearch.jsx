import { useEffect, useState } from 'react'
import { LoaderCircle, SearchX, Wifi } from 'lucide-react'
import Avatar from '../ui/Avatar'
import { useChat } from '../../store/chat'

/** Chatly foydalanuvchilarini username yoki ism bo‘yicha serverdan qidirish (kamida 2 ta belgi) */
export function useUserSearch(query) {
  const { searchUsers, contactsById } = useChat()
  const q = query.trim().replace(/^@/, '')
  const active = q.length >= 2
  const [found, setFound] = useState({ q: '', ids: [], error: null })

  useEffect(() => {
    if (!active) return
    let alive = true
    const t = setTimeout(async () => {
      const res = await searchUsers(q)
      if (alive) setFound({ q, ids: res.users.map((u) => u.id), error: res.error ?? null })
    }, 300)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q, active, searchUsers])

  const done = active && found.q === q
  return { active, loading: active && !done, error: done ? found.error : null, users: done ? found.ids.map((id) => contactsById[id]).filter(Boolean) : [] }
}

/** Qidiruv natijalari ro‘yxati. `action(user)` — o‘ng tomondagi tugma */
export function PeopleResults({ search, onSelect, action }) {
  if (search.loading) {
    return (
      <div className="flex justify-center py-10 text-muted" role="status" aria-label="Qidirilmoqda">
        <LoaderCircle className="size-6 animate-spin" />
      </div>
    )
  }
  if (search.error || !search.users.length) {
    const Icon = search.error ? Wifi : SearchX
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted">
        <Icon className="size-8 text-subtle" />
        <p>{search.error ?? 'Hech kim topilmadi. Do‘stingiz Chatly’da ro‘yxatdan o‘tganini va username to‘g‘riligini tekshiring.'}</p>
      </div>
    )
  }
  return (
    <div className="-mx-2 space-y-0.5">
      {search.users.map((u) => (
        <div key={u.id} className="flex items-center gap-2 rounded-2xl px-2 py-2 transition-colors hover:bg-hover">
          <button type="button" onClick={() => onSelect(u)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <Avatar src={u.avatar} name={u.name} size={44} online={u.online} dotClassName="ring-elevated" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{u.name}</span>
              <span className="block truncate text-[13px] text-muted">@{u.username}</span>
            </span>
          </button>
          {action?.(u)}
        </div>
      ))}
    </div>
  )
}
