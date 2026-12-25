import { useMemo, useState } from 'react'
import { Camera, Users } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input, Textarea } from '../ui/Input'
import Avatar from '../ui/Avatar'
import AvatarPicker from './AvatarPicker'
import ContactPickList from './ContactPickList'
import { useToast } from '../ui/Toast'
import { useChat } from '../../store/chat'

/** Guruh nomi, tavsifi va rasmini tahrirlash */
export function EditGroupModal({ chatId, onClose }) {
  const { chats, updateGroup } = useChat()
  const toast = useToast()
  const group = chats.find((c) => c.id === chatId)
  const [name, setName] = useState(group?.name ?? '')
  const [description, setDescription] = useState(group?.description ?? '')
  const [avatar, setAvatar] = useState(group?.avatar ?? '')
  const [error, setError] = useState('')
  const [picker, setPicker] = useState(false)
  const [saving, setSaving] = useState(false)

  if (!group) return null

  const save = async (e) => {
    e?.preventDefault()
    if (!name.trim()) {
      setError('Guruh nomini kiriting')
      return
    }
    setSaving(true)
    const ok = await updateGroup(chatId, { name, description, avatar })
    setSaving(false)
    if (!ok) return
    toast.success('Guruh yangilandi')
    onClose()
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Guruhni tahrirlash"
        footer={
          <>
            <Button variant="secondary" block onClick={onClose}>
              Bekor qilish
            </Button>
            <Button type="submit" form="group-form" block loading={saving}>
              Saqlash
            </Button>
          </>
        }
      >
        <form id="group-form" onSubmit={save} className="space-y-4" noValidate>
          <div className="flex justify-center py-2">
            <button type="button" onClick={() => setPicker(true)} className="group relative" aria-label="Guruh rasmini o‘zgartirish">
              <Avatar src={avatar} name={name} size={96} />
              <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full bg-accent text-on-accent shadow-lg ring-4 ring-elevated transition-transform group-hover:scale-105">
                <Camera className="size-[18px]" />
              </span>
            </button>
          </div>
          <Input
            label="Guruh nomi *"
            icon={Users}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError('')
            }}
            error={error}
            maxLength={48}
            autoFocus
          />
          <Textarea label="Tavsif" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={160} rows={3} />
        </form>
      </Modal>
      {picker && (
        <AvatarPicker onClose={() => setPicker(false)} value={avatar} onSave={(v) => v && setAvatar(v)} allowGradient title="Guruh rasmi" />
      )}
    </>
  )
}

/** Guruhga yangi a’zolar qo‘shish */
export function AddMembersModal({ chatId, onClose }) {
  const { chats, contacts, addMembers } = useChat()
  const toast = useToast()
  const group = chats.find((c) => c.id === chatId)
  const [selected, setSelected] = useState([])
  const [saving, setSaving] = useState(false)
  const available = useMemo(() => contacts.filter((c) => !group?.members?.includes(c.id)), [contacts, group])

  if (!group) return null

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  return (
    <Modal
      open
      onClose={onClose}
      title="A’zo qo‘shish"
      description={group.name}
      footer={
        <>
          <Button variant="secondary" block onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            block
            disabled={!selected.length}
            loading={saving}
            onClick={async () => {
              setSaving(true)
              const ok = await addMembers(chatId, selected)
              setSaving(false)
              if (!ok) return
              toast.success('A’zolar qo‘shildi', `${selected.length} ta yangi a’zo`)
              onClose()
            }}
          >
            Qo‘shish {selected.length > 0 && `(${selected.length})`}
          </Button>
        </>
      }
    >
      <ContactPickList
        contacts={available}
        selected={selected}
        onToggle={toggle}
        exclude={group.members}
        emptyText={contacts.length ? 'Barcha kontaktlar allaqachon guruhda. Boshqa odamni username bo‘yicha qidiring.' : undefined}
      />
    </Modal>
  )
}
