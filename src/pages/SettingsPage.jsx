import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  BellRing,
  Check,
  ChevronRight,
  Database,
  Eraser,
  Eye,
  Image,
  KeyRound,
  Keyboard,
  LogOut,
  Mail,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sparkle,
  Sun,
  Trash2,
  UserRound,
  Users,
  Volume2,
} from 'lucide-react'
import Avatar from '../components/ui/Avatar'
import PremiumBadge, { PremiumMark } from '../components/ui/PremiumBadge'
import { Button } from '../components/ui/Button'
import { PasswordInput } from '../components/ui/Input'
import { Segmented, Switch } from '../components/ui/Controls'
import { useToast } from '../components/ui/Toast'
import { useConfirm } from '../components/ui/Confirm'
import { useAuth } from '../store/auth'
import { useChat } from '../store/chat'
import { useSettings } from '../store/settings'
import { ACCENTS, FONT_SIZES, WALLPAPERS, wallpaperClass } from '../lib/theme'
import { sounds } from '../lib/sound'
import { cn } from '../lib/utils'

const SECTIONS = [
  { id: 'premium', label: 'Chatly Premium', icon: Sparkle },
  { id: 'appearance', label: 'Ko‘rinish', icon: Palette },
  { id: 'notifications', label: 'Bildirishnomalar', icon: BellRing },
  { id: 'chats', label: 'Chat sozlamalari', icon: MessageCircle },
  { id: 'account', label: 'Profil va xavfsizlik', icon: KeyRound },
  { id: 'data', label: 'Ma’lumotlar', icon: Database },
]

function Section({ id, title, description, children }) {
  return (
    <section id={`s-${id}`} data-section={id} className="scroll-mt-4 rounded-3xl border border-line bg-panel p-2 sm:p-3">
      <div className="px-3 pt-2 pb-3">
        <h2 className="text-[17px] font-bold">{title}</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  )
}

function Row({ icon: Icon, title, description, children, disabled, onClick, color = 'bg-accent/12 text-link' }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn('flex w-full items-center gap-4 rounded-2xl px-3 py-3 text-left transition-[opacity,background-color]', onClick && 'hover:bg-hover', disabled && 'opacity-45')}
    >
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', color)}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {description && <p className="text-[13px] leading-snug text-muted">{description}</p>}
      </div>
      {children}
    </Tag>
  )
}

function MiniBubbles() {
  return (
    <div className="flex h-full flex-col justify-center gap-1.5 p-2.5">
      <span className="h-2.5 w-3/5 rounded-full bg-bubble-in shadow-sm ring-1 ring-line/60" />
      <span className="ml-auto h-2.5 w-1/2 rounded-full bg-accent" />
      <span className="h-2.5 w-2/5 rounded-full bg-bubble-in shadow-sm ring-1 ring-line/60" />
    </div>
  )
}

export default function SettingsPage() {
  const { settings, updateSettings, resetSettings } = useSettings()
  const { user, changePassword, logout, deleteAccount } = useAuth()
  const { clearAllHistory } = useChat()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const location = useLocation()
  const scrollRef = useRef(null)
  const [active, setActive] = useState('premium')
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwErr, setPwErr] = useState({})
  const [pwSaving, setPwSaving] = useState(false)

  const n = settings.notifications
  const setN = (patch) => updateSettings({ notifications: patch })

  const goTo = (id) => {
    const el = scrollRef.current?.querySelector(`#s-${id}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setActive(id)
  }

  useEffect(() => {
    const section = location.state?.section
    if (section) requestAnimationFrame(() => goTo(section))
  }, [location.state]) // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const box = scrollRef.current
    if (!box) return
    let current = SECTIONS[0].id
    for (const el of box.querySelectorAll('[data-section]')) {
      if (el.offsetTop - box.offsetTop <= box.scrollTop + 120) current = el.dataset.section
    }
    setActive(current)
  }

  // ---------- Amallar ----------
  const toggleDesktop = async (value) => {
    if (!value) {
      setN({ desktop: false })
      return
    }
    if (!('Notification' in window)) {
      toast.error('Qo‘llab-quvvatlanmaydi', 'Brauzeringiz tizim bildirishnomalarini qo‘llab-quvvatlamaydi')
      return
    }
    let perm = Notification.permission
    if (perm === 'default') perm = await Notification.requestPermission()
    if (perm === 'granted') {
      setN({ desktop: true })
      toast.success('Brauzer bildirishnomalari yoqildi', 'Chatly boshqa oyna ortida bo‘lganda ham xabar beradi')
    } else {
      toast.error('Ruxsat berilmadi', 'Brauzer sozlamalarida bildirishnomalarga ruxsat bering')
    }
  }

  const testNotification = () => {
    if (n.sound) sounds.message()
    toast.message({ title: 'Chatly', body: n.preview ? 'Bu sinov bildirishnomasi. Hammasi ishlayapti!' : 'Yangi xabar', avatar: user.avatar })
  }

  const onChangePassword = async (e) => {
    e.preventDefault()
    if (pwSaving) return
    if (!pw.current) return setPwErr({ current: 'Joriy parolni kiriting' })
    if (pw.next !== pw.confirm) return setPwErr({ confirm: 'Parollar mos kelmadi' })
    setPwSaving(true)
    const res = await changePassword(pw.current, pw.next)
    setPwSaving(false)
    if (!res.ok) {
      if (res.field) setPwErr({ [res.field]: res.error })
      else toast.error('Parol o‘zgartirilmadi', res.error)
      return
    }
    setPw({ current: '', next: '', confirm: '' })
    setPwErr({})
    toast.success('Parol o‘zgartirildi', 'Keyingi safar yangi parol bilan kiring')
  }

  const setPwField = (k) => (e) => {
    setPw((p) => ({ ...p, [k]: e.target.value }))
    setPwErr((er) => ({ ...er, [k]: null }))
  }

  const onClearHistory = async () => {
    if (await confirm({ title: 'Barcha chatlar tarixini tozalash', message: 'Barcha chat va guruhlardagi xabarlar faqat sizda o‘chadi, suhbatdoshlaringizda qoladi. Kontaktlar va guruhlar saqlanadi.', confirmText: 'Tozalash', danger: true })) {
      if (await clearAllHistory()) toast.success('Barcha chatlar tarixi tozalandi')
    }
  }
  const onResetSettings = async () => {
    if (await confirm({ title: 'Sozlamalarni tiklash', message: 'Mavzu, ranglar va bildirishnoma sozlamalari standart holatga qaytariladi.', confirmText: 'Tiklash', icon: RotateCcw })) {
      resetSettings()
      toast.success('Sozlamalar tiklandi')
    }
  }
  const onDeleteAccount = async () => {
    const ok = await confirm({
      title: 'Hisobni o‘chirish',
      message: `@${user.username} hisobi, profilingiz va kontaktlaringiz butunlay o‘chadi. Yozgan xabarlaringiz suhbatdoshlaringizda «O‘chirilgan akkaunt» nomi bilan qoladi. Bu amalni qaytarib bo‘lmaydi!`,
      confirmText: 'Hisobni o‘chirish',
      danger: true,
    })
    if (!ok) return
    const res = await deleteAccount()
    if (!res.ok) toast.error('Hisob o‘chirilmadi', res.error)
    else toast.success('Hisob o‘chirildi', 'Chatly’dan foydalanganingiz uchun rahmat!')
  }
  const onLogout = async () => {
    if (await confirm({ title: 'Hisobdan chiqish', message: 'Haqiqatan ham Chatly’dan chiqmoqchimisiz?', confirmText: 'Chiqish', danger: true, icon: LogOut })) logout()
  }

  const profileCard = (
    <button
      type="button"
      onClick={() => navigate('/profile')}
      className="flex w-full items-center gap-3.5 rounded-3xl border border-line bg-panel p-4 text-left transition-colors hover:bg-hover"
    >
      <Avatar src={user.avatar} name={user.name} size={56} online />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[17px] font-bold">
          <span className="truncate">{user.name}</span>
          <PremiumBadge size={16} />
        </p>
        <p className="truncate text-sm text-muted">@{user.username}</p>
      </div>
      <ChevronRight className="size-5 text-subtle" />
    </button>
  )

  return (
    <div className="flex min-h-0 flex-1">
      {/* Bo‘limlar navigatsiyasi (katta ekran) */}
      <aside className="hidden w-[300px] shrink-0 flex-col border-r border-line bg-panel p-4 lg:flex">
        <h1 className="px-2 pt-2 pb-4 text-[22px] font-extrabold tracking-tight">Sozlamalar</h1>
        {profileCard}
        <nav className="mt-4 space-y-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goTo(s.id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[15px] font-semibold transition-colors',
                active === s.id ? 'bg-accent/15 text-link' : 'text-muted hover:bg-hover hover:text-fg',
              )}
            >
              <s.icon className="size-5" />
              {s.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto">
          <Button variant="danger-soft" icon={LogOut} block onClick={onLogout}>
            Chiqish
          </Button>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-app">
        <header className="flex h-[68px] shrink-0 items-center gap-2 border-b border-line bg-panel px-4 lg:hidden">
          <h1 className="flex-1 text-[22px] font-extrabold tracking-tight">Sozlamalar</h1>
        </header>

        <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-2xl animate-fade-in space-y-4 px-4 py-5 sm:px-6 lg:py-8">
            <div className="lg:hidden">{profileCard}</div>

            {/* ---------- Premium ---------- */}
            <Section id="premium" title="Chatly Premium">
              <div className="mx-3 mb-2 flex items-center gap-3 rounded-2xl border border-line bg-linear-to-br from-[#4cc3e6]/15 to-[#9a7bff]/20 p-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-panel sm:size-14">
                  <PremiumMark size={30} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">Premium yoqilgan</p>
                  <p className="text-[13px] leading-snug text-muted">Hammaga bepul va muddatsiz</p>
                </div>
                <span className="hidden shrink-0 rounded-full bg-emerald-500/15 px-3 py-1 sm:block text-xs font-bold text-emerald-600 dark:text-emerald-400">Bepul</span>
              </div>
              <Row icon={Palette} title="Qo‘shimcha ranglar va chat fonlari" description="6 ta Premium rang va 4 ta Premium fon" onClick={() => goTo('appearance')}>
                <ChevronRight className="size-5 text-subtle" />
              </Row>
              <Row icon={Image} title="Profil muqovasi" description="Profilingiz uchun 8 xil muqova" onClick={() => navigate('/profile')}>
                <ChevronRight className="size-5 text-subtle" />
              </Row>
              <Row icon={Sparkle} title="Premium nishoni" description="Ismlar yonida nishon ko‘rsatiladi">
                <Switch checked={settings.premiumBadge} onChange={(v) => updateSettings({ premiumBadge: v })} label="Premium nishoni" />
              </Row>
            </Section>

            {/* ---------- Ko‘rinish ---------- */}
            <Section id="appearance" title="Ko‘rinish" description="Ilovaning tashqi ko‘rinishini sozlang">
              <div className="space-y-5 px-3 pb-3">
                <div>
                  <p className="mb-2 text-[13px] font-semibold text-muted">Mavzu</p>
                  <Segmented
                    value={settings.theme}
                    onChange={(v) => updateSettings({ theme: v })}
                    options={[
                      { value: 'dark', label: 'Qorong‘i', icon: Moon },
                      { value: 'light', label: 'Yorug‘', icon: Sun },
                      { value: 'system', label: 'Tizim', icon: Monitor },
                    ]}
                  />
                </div>

                <div>
                  <p className="mb-2.5 text-[13px] font-semibold text-muted">Asosiy rang</p>
                  {[false, true].map((premium) => (
                    <div key={String(premium)} className={cn('flex flex-wrap gap-x-3 gap-y-3', premium && 'mt-4')}>
                      {premium && (
                        <p className="flex w-full items-center gap-1.5 text-[13px] font-semibold text-muted">
                          <PremiumMark size={14} /> Premium ranglar
                        </p>
                      )}
                      {Object.entries(ACCENTS)
                        .filter(([, a]) => !!a.premium === premium)
                        .map(([id, a]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => updateSettings({ accent: id })}
                            className="group flex flex-col items-center gap-1.5"
                            aria-label={a.label}
                            title={a.label}
                          >
                            <span
                              className={cn(
                                'grid size-11 place-items-center rounded-full ring-offset-2 ring-offset-panel transition-transform group-hover:scale-110',
                                settings.accent === id && 'ring-2',
                              )}
                              style={{ background: a.accent, color: a.on, '--tw-ring-color': a.accent }}
                            >
                              {settings.accent === id && <Check className="size-5" strokeWidth={3} />}
                            </span>
                            <span className={cn('text-xs font-medium', settings.accent === id ? 'text-fg' : 'text-muted')}>{a.label}</span>
                          </button>
                        ))}
                    </div>
                  ))}
                </div>

                <div>
                  <p className="mb-2.5 text-[13px] font-semibold text-muted">Chat foni</p>
                  <div className="grid grid-cols-4 gap-2.5">
                    {WALLPAPERS.map((w) => (
                      <button key={w.id} type="button" onClick={() => updateSettings({ wallpaper: w.id })} className="group flex flex-col items-center gap-1.5">
                        <span
                          className={cn(
                            'h-20 w-full overflow-hidden rounded-2xl border bg-chat transition-all',
                            w.className,
                            settings.wallpaper === w.id ? 'border-accent ring-2 ring-accent/50' : 'border-line group-hover:border-subtle',
                          )}
                        >
                          <MiniBubbles />
                        </span>
                        <span className={cn('flex items-center gap-1 text-xs font-medium', settings.wallpaper === w.id ? 'text-fg' : 'text-muted')}>
                          {w.label}
                          {w.premium && <PremiumMark size={11} />}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[13px] font-semibold text-muted">Xabar shrifti o‘lchami</p>
                  <Segmented
                    value={settings.fontSize}
                    onChange={(v) => updateSettings({ fontSize: v })}
                    options={Object.entries(FONT_SIZES).map(([value, f]) => ({ value, label: f.label }))}
                  />
                  <div className={cn('mt-3 space-y-2 rounded-2xl border border-line bg-chat p-4', wallpaperClass(settings.wallpaper))}>
                    <div className="w-fit max-w-[80%] rounded-[18px] rounded-bl-md bg-bubble-in px-3.5 py-2 shadow-sm ring-1 ring-line/70">
                      <p className="msg-text">Salom! Shrift o‘lchami qanday?</p>
                    </div>
                    <div className="ml-auto w-fit max-w-[80%] rounded-[18px] rounded-br-md bg-accent px-3.5 py-2 text-on-accent shadow-sm">
                      <p className="msg-text">Juda qulay, rahmat!</p>
                    </div>
                  </div>
                </div>
              </div>
            </Section>

            {/* ---------- Bildirishnomalar ---------- */}
            <Section id="notifications" title="Bildirishnomalar" description="Yangi xabarlar haqida qanday xabar berilishini tanlang">
              <Row icon={BellRing} title="Bildirishnomalar" description="Yangi xabarlar uchun ilova ichidagi xabarnomalar">
                <Switch checked={n.enabled} onChange={(v) => setN({ enabled: v })} label="Bildirishnomalar" />
              </Row>
              <Row icon={Volume2} title="Ovoz" description="Xabar kelganda va yuborilganda ovoz chiqarish" disabled={!n.enabled}>
                <Switch checked={n.sound} onChange={(v) => setN({ sound: v })} disabled={!n.enabled} label="Ovoz" />
              </Row>
              <Row icon={Eye} title="Xabar matnini ko‘rsatish" description="Bildirishnomada xabar mazmunini ko‘rsatish" disabled={!n.enabled}>
                <Switch checked={n.preview} onChange={(v) => setN({ preview: v })} disabled={!n.enabled} label="Xabar matni" />
              </Row>
              <Row icon={Users} title="Guruh bildirishnomalari" description="Guruhlardagi yangi xabarlar haqida xabar berish" disabled={!n.enabled}>
                <Switch checked={n.groups} onChange={(v) => setN({ groups: v })} disabled={!n.enabled} label="Guruhlar" />
              </Row>
              <Row icon={Monitor} title="Brauzer bildirishnomalari" description="Sahifa fonda bo‘lganda tizim xabarnomasi" disabled={!n.enabled}>
                <Switch checked={n.desktop} onChange={toggleDesktop} disabled={!n.enabled} label="Brauzer bildirishnomalari" />
              </Row>
              <div className="px-3 pt-1 pb-2">
                <Button variant="soft" size="sm" icon={BellRing} onClick={testNotification} disabled={!n.enabled}>
                  Sinov bildirishnomasi
                </Button>
              </div>
            </Section>

            {/* ---------- Chat sozlamalari ---------- */}
            <Section id="chats" title="Chat sozlamalari">
              <Row icon={Keyboard} title="Enter bilan yuborish" description={settings.enterToSend ? 'Enter — yuborish, Shift+Enter — yangi qator' : 'Ctrl+Enter — yuborish, Enter — yangi qator'}>
                <Switch checked={settings.enterToSend} onChange={(v) => updateSettings({ enterToSend: v })} label="Enter bilan yuborish" />
              </Row>
            </Section>

            {/* ---------- Profil va xavfsizlik ---------- */}
            <Section id="account" title="Profil va xavfsizlik">
              <Row icon={UserRound} title="Profilni tahrirlash" description="Ism, username, bio va avatar" onClick={() => navigate('/profile')}>
                <ChevronRight className="size-5 text-subtle" />
              </Row>
              <Row icon={Mail} title="Email" description={user.email} />
              <form onSubmit={onChangePassword} noValidate className="mx-3 mt-1 mb-3 space-y-3 rounded-2xl bg-surface p-4">
                <p className="flex items-center gap-2 font-semibold">
                  <KeyRound className="size-4 text-link" /> Parolni o‘zgartirish
                </p>
                {/* Parol menejerlari qaysi hisob paroli o‘zgarayotganini bilishi uchun */}
                <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
                <PasswordInput placeholder="Joriy parol" value={pw.current} onChange={setPwField('current')} error={pwErr.current} autoComplete="current-password" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <PasswordInput placeholder="Yangi parol" value={pw.next} onChange={setPwField('next')} error={pwErr.next} autoComplete="new-password" />
                  <PasswordInput placeholder="Yangi parolni takrorlang" value={pw.confirm} onChange={setPwField('confirm')} error={pwErr.confirm} autoComplete="new-password" />
                </div>
                <Button type="submit" size="sm" loading={pwSaving} disabled={!pw.current || !pw.next || !pw.confirm}>
                  Parolni yangilash
                </Button>
              </form>
            </Section>

            {/* ---------- Ma’lumotlar ---------- */}
            <Section id="data" title="Ma’lumotlar" description="Chatlar, guruhlar va fayllar serverda saqlanadi — istalgan qurilmadan kirsangiz ko‘rinadi">
              <Row icon={Eraser} title="Chat tarixini tozalash" description="Barcha chatlardagi xabarlarni o‘zingizdan o‘chirish">
                <Button variant="secondary" size="sm" onClick={onClearHistory}>
                  Tozalash
                </Button>
              </Row>
              <Row icon={Palette} title="Sozlamalarni tiklash" description="Ko‘rinish va bildirishnomalarni standartga qaytarish">
                <Button variant="secondary" size="sm" onClick={onResetSettings}>
                  Tiklash
                </Button>
              </Row>
              <Row icon={Trash2} title="Hisobni o‘chirish" description="Hisob va profilni butunlay o‘chirish" color="bg-danger/10 text-danger">
                <Button variant="danger-soft" size="sm" onClick={onDeleteAccount}>
                  O‘chirish
                </Button>
              </Row>
            </Section>

            <Button variant="danger-soft" icon={LogOut} block size="lg" onClick={onLogout} className="lg:hidden">
              Hisobdan chiqish
            </Button>

            <p className="pt-2 pb-4 text-center text-xs text-subtle">Chatly v2.0 · React + Tailwind CSS + Supabase</p>
          </div>
        </div>
      </div>
    </div>
  )
}
