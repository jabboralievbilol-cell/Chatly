import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Camera, Pencil, Users, X } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input, Textarea } from '../ui/Input'
import Avatar from '../ui/Avatar'
import AvatarPicker from './AvatarPicker'
import ContactPickList from './ContactPickList'
import { useToast } from '../ui/Toast'
import { useChat } from '../../store/chat'
import { GROUP_GRADIENTS, GROUP_ICONS, gradientAvatar } from '../../lib/avatar'
import { firstName } from '../../lib/utils'

/** Guruh yaratish: 1) nom, rasm va tavsif  2) a’zolarni tanlash */
export default function CreateGroupModal({ onClose, preselected = [] }) {
  const { contacts, contactsById, createGroup } = useChat()
  const navigate = useNavigate()
  const toast = useToast()

  const [step, setStep] = useState(1)
  const [selected, setSelected] = useState(preselected)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [avatar, setAvatar] = useState(() => gradientAvatar(Math.floor(Math.random() * GROUP_GRADIENTS.length), GROUP_ICONS[0].id))
  const [error, setError] = useState('')
  const [picker, setPicker] = useState(false)
  const [saving, setSaving] = useState(false)

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const next = () => {
    if (!name.trim()) {
      setError('Guruh nomini kiriting')
      return
    }
    setStep(2)
  }

  const create = async () => {
    if (!name.trim()) {
      setStep(1)
      setError('Guruh nomini kiriting')
      return
    }
    if (!selected.length || saving) return
    setSaving(true)
    const id = await createGroup({ name, description, avatar, members: selected })
    setSaving(false)
    if (!id) return
    toast.success('Guruh yaratildi', name.trim())
    onClose()
    navigate(`/chats/${id}`)
  }

  const members = selected.map((id) => contactsById[id]).filter(Boolean)

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={step === 1 ? 'Yangi guruh' : 'A’zolar qo‘shish'}
        description={step === 1 ? '1/2 · Nom, rasm va tavsif' : `2/2 · A’zolarni tanlang (${selected.length} ta tanlandi)`}
        footer={
          step === 1 ? (
            <>
              <Button variant="secondary" block onClick={onClose}>
                Bekor qilish
              </Button>
              <Button block onClick={next}>
                Keyingi
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" icon={ArrowLeft} onClick={() => setStep(1)}>
                Orqaga
              </Button>
              <Button block disabled={!selected.length} loading={saving} onClick={create}>
                Guruh yaratish {selected.length > 0 && `(${selected.length})`}
              </Button>
            </>
          )
        }
      >
        {step === 1 ? (
          <div className="animate-fade-in space-y-4">
            <div className="flex flex-col items-center gap-2 py-2">
              <button type="button" onClick={() => setPicker(true)} className="group relative" aria-label="Guruh rasmini tanlash">
                <Avatar src={avatar} name={name || 'Guruh'} size={96} />
                <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Camera className="size-7" />
                </span>
                <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full bg-accent text-on-accent shadow-lg ring-4 ring-elevated">
                  <Camera className="size-[18px]" />
                </span>
              </button>
              <p className="text-xs text-muted">Rasmni o‘zgartirish uchun bosing</p>
            </div>

            <Input
              label="Guruh nomi *"
              icon={Users}
              placeholder="Masalan: Do‘stlar davrasi"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError('')
              }}
              onKeyDown={(e) => e.key === 'Enter' && next()}
              error={error}
              maxLength={48}
              autoFocus
            />
            <Textarea label="Tavsif" placeholder="Guruh nima haqida?" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={160} rows={2} />
          </div>
        ) : (
          <div className="animate-fade-in">
            {/* Qaysi guruhga qo‘shilayotgani */}
            <div className="mb-3 flex items-center gap-3 rounded-2xl bg-surface p-3">
              <Avatar src={avatar} name={name} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{name.trim()}</p>
                <p className="truncate text-[13px] text-muted">{description.trim() || 'Tavsif yo‘q'}</p>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                aria-label="Nom va tavsifni o‘zgartirish"
                title="Nom va tavsifni o‘zgartirish"
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-hover hover:text-fg"
              >
                <Pencil className="size-4" />
              </button>
            </div>

            {members.length > 0 && (
              <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1">
                {members.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggle(c.id)}
                    className="flex shrink-0 animate-scale-in items-center gap-1.5 rounded-full bg-accent/12 py-1 pr-2 pl-1 text-[13px] font-semibold text-link transition-colors hover:bg-danger/10 hover:text-danger"
                  >
                    <Avatar src={c.avatar} name={c.name} size={24} />
                    {firstName(c.name)}
                    <X className="size-3.5" />
                  </button>
                ))}
              </div>
            )}
            <ContactPickList contacts={contacts} selected={selected} onToggle={toggle} />
          </div>
        )}
      </Modal>

      {picker && (
        <AvatarPicker onClose={() => setPicker(false)} value={avatar} onSave={(v) => v && setAvatar(v)} allowGradient title="Guruh rasmi" />
      )}
    </>
  )
}
