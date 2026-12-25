import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, AtSign, Camera, CalendarDays, ChevronRight, KeyRound, LogOut, Mail, MessagesSquare, Palette, Phone, Settings, User, Users, UsersRound } from 'lucide-react'
import Avatar from '../components/ui/Avatar'
import PremiumBadge from '../components/ui/PremiumBadge'
import { Button, IconButton } from '../components/ui/Button'
import { Input, Textarea } from '../components/ui/Input'
import { useToast } from '../components/ui/Toast'
import { useConfirm } from '../components/ui/Confirm'
import AvatarPicker from '../components/modals/AvatarPicker'
import { useAuth } from '../store/auth'
import { useChat } from '../store/chat'
import { useSettings } from '../store/settings'
import { PROFILE_COVERS, coverBackground } from '../lib/theme'
import { cn, formatDate } from '../lib/utils'

export default function ProfilePage() {
  const { user, updateProfile, logout } = useAuth()
  const { contacts, chats } = useChat()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()

  const initial = { name: user.name, username: user.username, phone: user.phone ?? '', bio: user.bio ?? '' }
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [picker, setPicker] = useState(false)
  const [coverOpen, setCoverOpen] = useState(false)
  const { settings, updateSettings } = useSettings()
  const [saving, setSaving] = useState(false)

  const dirty = Object.keys(initial).some((k) => form[k] !== initial[k])
  const stats = [
    { icon: Users, label: 'Kontaktlar', value: contacts.length },
    { icon: UsersRound, label: 'Guruhlar', value: chats.filter((c) => c.type === 'group').length },
    { icon: MessagesSquare, label: 'Chatlar', value: chats.length },
  ]

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: key === 'username' ? e.target.value.toLowerCase() : e.target.value }))
    setErrors((er) => ({ ...er, [key]: null }))
  }

  const onSave = async (e) => {
    e.preventDefault()
    if (saving) return
    if (form.phone && !/^[+\d\s()-]{7,20}$/.test(form.phone.trim())) {
      setErrors({ phone: 'Telefon raqam noto‘g‘ri' })
      return
    }
    // Faqat o‘zgargan maydonlar yuboriladi
    const patch = {}
    for (const k of Object.keys(initial)) if (form[k] !== initial[k]) patch[k] = form[k]
    setSaving(true)
    const res = await updateProfile(patch)
    setSaving(false)
    if (!res.ok) {
      if (res.field) setErrors({ [res.field]: res.error })
      else toast.error('Profil saqlanmadi', res.error)
      return
    }
    setForm((f) => ({ ...f, name: f.name.trim(), username: f.username.trim().replace(/^@/, ''), phone: f.phone.trim(), bio: f.bio.trim() }))
    toast.success('Profil saqlandi', 'O‘zgarishlar muvaffaqiyatli saqlandi')
  }

  const onAvatar = async (value) => {
    const res = await updateProfile({ avatar: value })
    if (!res.ok) toast.error('Rasm saqlanmadi', res.error)
    else toast.success(value ? 'Rasm yangilandi' : 'Rasm olib tashlandi')
  }

  const onLogout = async () => {
    if (await confirm({ title: 'Hisobdan chiqish', message: 'Haqiqatan ham Chatly’dan chiqmoqchimisiz?', confirmText: 'Chiqish', danger: true, icon: LogOut })) logout()
  }

  const links = [
    { icon: Settings, label: 'Sozlamalar', desc: 'Mavzu, bildirishnomalar va boshqalar', onClick: () => navigate('/settings') },
    { icon: KeyRound, label: 'Parolni o‘zgartirish', desc: 'Hisob xavfsizligi', onClick: () => navigate('/settings', { state: { section: 'account' } }) },
  ]

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-app">
      <header className="flex h-[68px] shrink-0 items-center gap-2 border-b border-line bg-panel px-2 sm:px-4">
        <IconButton icon={ArrowLeft} label="Orqaga" onClick={() => navigate('/settings')} className="md:hidden" />
        <h1 className="flex-1 truncate text-xl font-extrabold tracking-tight md:pl-2">Mening profilim</h1>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl animate-fade-in px-4 py-6 sm:px-6 lg:py-8">
          <div className="overflow-hidden rounded-[32px] border border-line bg-panel">
            <div className="relative h-32 transition-[background] sm:h-44" style={{ background: coverBackground(settings.profileCover) }}>
              <div className="wall-dots absolute inset-0 opacity-40" />
              <div className="absolute top-3 right-3 left-3 flex items-center justify-end gap-2">
                {coverOpen && (
                  <div className="no-scrollbar flex animate-fade-in gap-1.5 overflow-x-auto rounded-full bg-black/40 p-1.5 backdrop-blur-md">
                    {PROFILE_COVERS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => updateSettings({ profileCover: c.id })}
                        className={cn('size-7 shrink-0 rounded-full border-2 transition-colors', settings.profileCover === c.id ? 'border-white' : 'border-white/25 hover:border-white/60')}
                        style={{ background: c.background }}
                        aria-label={`Muqova: ${c.label}`}
                        aria-pressed={settings.profileCover === c.id}
                        title={c.label}
                      />
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setCoverOpen((v) => !v)}
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/55"
                  aria-label="Muqovani o‘zgartirish"
                  aria-expanded={coverOpen}
                  title="Muqovani o‘zgartirish"
                >
                  <Palette className="size-5" />
                </button>
              </div>
            </div>
            <div className="flex flex-col items-center px-5 pb-7 text-center sm:px-8">
              <div className="relative -mt-16">
                <div className="rounded-full bg-panel p-1.5">
                  <Avatar src={user.avatar} name={user.name} size={128} />
                </div>
                <button
                  type="button"
                  onClick={() => setPicker(true)}
                  className="absolute right-1 bottom-1 grid size-10 place-items-center rounded-full bg-accent text-on-accent shadow-lg ring-4 ring-panel transition-transform hover:scale-105"
                  aria-label="Avatarni o‘zgartirish"
                  title="Avatarni o‘zgartirish"
                >
                  <Camera className="size-5" />
                </button>
              </div>
              <h2 className="mt-4 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
                {user.name}
                <PremiumBadge size={20} />
              </h2>
              <p className="text-sm text-muted">@{user.username}</p>
              {user.bio && <p className="mt-2 max-w-md text-[15px] leading-relaxed">{user.bio}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-500">
                  <span className="size-1.5 rounded-full bg-emerald-500" /> online
                </span>
                <span className="flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 font-medium text-muted">
                  <CalendarDays className="size-3.5" /> {formatDate(user.createdAt)} dan beri
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-3xl border border-line bg-panel p-4 text-center">
                <s.icon className="mx-auto mb-1.5 size-5 text-link" />
                <p className="text-xl font-extrabold">{s.value}</p>
                <p className="truncate text-xs text-muted">{s.label}</p>
              </div>
            ))}
          </div>

          <form onSubmit={onSave} noValidate className="mt-4 rounded-3xl border border-line bg-panel p-5 sm:p-6">
            <h3 className="text-lg font-bold">Shaxsiy ma’lumotlar</h3>
            <p className="mb-5 text-sm text-muted">Bu ma’lumotlar kontaktlaringizga ko‘rinadi</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Ism" icon={User} value={form.name} onChange={update('name')} error={errors.name} maxLength={48} />
              <Input label="Username" icon={AtSign} value={form.username} onChange={update('username')} error={errors.username} maxLength={24} />
              <Input
                label="Telefon raqam"
                icon={Phone}
                placeholder="+998 90 123 45 67"
                inputMode="tel"
                value={form.phone}
                onChange={update('phone')}
                error={errors.phone}
                hint="Faqat sizga ko‘rinadi"
              />
              <Input label="Email" icon={Mail} type="email" value={user.email} readOnly hint="Kirish uchun ishlatiladi · o‘zgartirib bo‘lmaydi" />
              <Textarea label="Bio" placeholder="O‘zingiz haqingizda qisqacha..." value={form.bio} onChange={update('bio')} maxLength={140} rows={3} className="sm:col-span-2" />
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                disabled={!dirty || saving}
                onClick={() => {
                  setForm(initial)
                  setErrors({})
                }}
              >
                Bekor qilish
              </Button>
              <Button type="submit" disabled={!dirty} loading={saving}>
                O‘zgarishlarni saqlash
              </Button>
            </div>
          </form>

          <div className="mt-4 rounded-3xl border border-line bg-panel p-2">
            {links.map((l) => (
              <button key={l.label} type="button" onClick={l.onClick} className="flex w-full items-center gap-4 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-hover">
                <span className="grid size-10 place-items-center rounded-xl bg-accent/12 text-link">
                  <l.icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{l.label}</p>
                  <p className="text-xs text-muted">{l.desc}</p>
                </div>
                <ChevronRight className="size-5 text-subtle" />
              </button>
            ))}
            <button type="button" onClick={onLogout} className="flex w-full items-center gap-4 rounded-2xl px-3 py-3 text-left text-danger transition-colors hover:bg-danger/10">
              <span className="grid size-10 place-items-center rounded-xl bg-danger/10">
                <LogOut className="size-5" />
              </span>
              <p className="flex-1 font-semibold">Hisobdan chiqish</p>
            </button>
          </div>
        </div>
      </div>

      {picker && <AvatarPicker onClose={() => setPicker(false)} value={user.avatar} onSave={onAvatar} name={user.name} allowRemove title="Profil rasmi" />}
    </div>
  )
}
