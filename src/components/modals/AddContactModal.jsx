import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, UserPlus, UserSearch } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { SearchInput } from '../ui/Input'
import { useToast } from '../ui/Toast'
import { PeopleResults, useUserSearch } from '../people/PeopleSearch'
import { useChat } from '../../store/chat'

/** Kontakt qo‘shish: Chatly foydalanuvchisini topib, ro‘yxatga kiritish */
export default function AddContactModal({ onClose }) {
  const { me, addContact } = useChat()
  const navigate = useNavigate()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(null)
  const search = useUserSearch(query)

  const add = async (user) => {
    setBusy(user.id)
    const ok = await addContact(user.id)
    setBusy(null)
    if (ok) toast.success('Kontakt qo‘shildi', user.name)
  }

  return (
    <Modal open onClose={onClose} title="Kontakt qo‘shish" description="Do‘stingizni username yoki ismi bo‘yicha toping">
      <SearchInput value={query} onChange={setQuery} placeholder="@username yoki ism..." autoFocus className="mb-3" />
      {search.active ? (
        <PeopleResults
          search={search}
          onSelect={(u) => {
            onClose()
            navigate(`/contacts/${u.id}`)
          }}
          action={(u) =>
            u.isContact ? (
              <span className="flex shrink-0 items-center gap-1 px-2 text-[13px] font-semibold text-link">
                <Check className="size-4" /> Qo‘shilgan
              </span>
            ) : (
              <Button size="sm" variant="soft" icon={UserPlus} loading={busy === u.id} onClick={() => add(u)}>
                Qo‘shish
              </Button>
            )
          }
        />
      ) : (
        <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-muted">
          <UserSearch className="size-9 text-subtle" />
          <p>Kamida 2 ta belgi yozing.</p>
          <p>
            Do‘stlaringiz sizni <b className="text-fg">@{me.username}</b> orqali topadi.
          </p>
        </div>
      )}
    </Modal>
  )
}
