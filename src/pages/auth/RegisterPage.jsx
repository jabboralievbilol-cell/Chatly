import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AtSign, CircleCheck, CircleX, LoaderCircle, Lock, Mail, User, UserPlus } from 'lucide-react'
import AuthLayout from './AuthLayout'
import { LogoMark } from '../../components/ui/Logo'
import { Button } from '../../components/ui/Button'
import { Input, PasswordInput } from '../../components/ui/Input'
import { Checkbox } from '../../components/ui/Controls'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'
import { cleanUsername, isUsernameAvailable, useAuth, validateUsername } from '../../store/auth'
import { cn, firstName } from '../../lib/utils'

function passwordStrength(p) {
  let s = 0
  if (p.length >= 6) s++
  if (p.length >= 10) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/\d/.test(p)) s++
  if (/[^A-Za-z0-9]/.test(p)) s++
  return Math.min(4, s)
}
const STRENGTH = [
  { label: 'Juda zaif', color: 'bg-red-500', text: 'text-red-500' },
  { label: 'Zaif', color: 'bg-orange-500', text: 'text-orange-500' },
  { label: 'O‘rtacha', color: 'bg-amber-500', text: 'text-amber-500' },
  { label: 'Yaxshi', color: 'bg-lime-500', text: 'text-lime-500' },
  { label: 'Kuchli', color: 'bg-emerald-500', text: 'text-emerald-500' },
]

export default function RegisterPage() {
  const { register } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '', confirm: '' })
  const [agree, setAgree] = useState(false)
  const [terms, setTerms] = useState(false)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: key === 'username' ? e.target.value.toLowerCase() : e.target.value }))
    setErrors((er) => ({ ...er, [key]: null }))
  }

  const uname = cleanUsername(form.username)
  const unameError = uname ? validateUsername(uname) : null
  const strength = passwordStrength(form.password)

  // Username bo‘shligini Supabase’da tekshirish (yozish to‘xtagach)
  const [avail, setAvail] = useState({ name: '', status: null })
  useEffect(() => {
    if (!uname || unameError) return
    let alive = true
    const t = setTimeout(async () => {
      const free = await isUsernameAvailable(uname)
      if (alive) setAvail({ name: uname, status: free === null ? 'unknown' : free ? 'free' : 'taken' })
    }, 400)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [uname, unameError])
  const unameStatus = !uname || unameError ? null : avail.name === uname ? avail.status : 'checking'
  const unameTaken = unameStatus === 'taken'

  const submit = async (e) => {
    e.preventDefault()
    if (loading) return
    if (form.password && form.password !== form.confirm) {
      setErrors({ confirm: 'Parollar mos kelmadi' })
      return
    }
    if (!agree) {
      setErrors({ agree: 'Davom etish uchun shartlarga rozilik bildiring' })
      return
    }
    setLoading(true)
    setErrors({})
    const res = await register(form)
    if (!res.ok) {
      setLoading(false)
      if (res.field) setErrors({ [res.field]: res.error })
      else toast.error('Ro‘yxatdan o‘tib bo‘lmadi', res.error)
      return
    }
    toast.success(`Hisob yaratildi! Xush kelibsiz, ${firstName(res.user.name)}`, 'Do‘stlaringizni username bo‘yicha topib, yozishni boshlang.')
  }

  return (
    <AuthLayout>
      <div className="mb-7">
        <LogoMark size={56} className="mb-6 lg:hidden" />
        <h1 className="text-3xl font-extrabold tracking-tight">Hisob yaratish</h1>
        <p className="mt-2 text-muted">Chatly’ga qo‘shiling — bir daqiqa ham ketmaydi</p>
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Ismingiz" icon={User} placeholder="Ali Valiyev" autoComplete="name" value={form.name} onChange={update('name')} error={errors.name} maxLength={48} autoFocus />
        <Input
          label="Username"
          icon={AtSign}
          placeholder="ali_valiyev"
          autoComplete="nickname"
          autoCapitalize="none"
          spellCheck={false}
          value={form.username}
          onChange={update('username')}
          error={errors.username || (unameTaken ? 'Bu username band' : null)}
          hint={!uname ? 'Lotin harflari, raqamlar va _ (3–24 belgi)' : unameError ?? undefined}
          maxLength={24}
          right={
            unameStatus === 'checking' ? (
              <LoaderCircle className="size-5 animate-spin text-subtle" aria-label="Tekshirilmoqda" />
            ) : unameStatus === 'taken' ? (
              <CircleX className="size-5 text-danger" aria-label="Band" />
            ) : unameStatus === 'free' ? (
              <CircleCheck className="size-5 text-emerald-500" aria-label="Bo‘sh" />
            ) : null
          }
        />
        <Input
          label="Email"
          icon={Mail}
          type="email"
          placeholder="siz@example.com"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={form.email}
          onChange={update('email')}
          error={errors.email}
        />
        <div>
          <PasswordInput
            label="Parol"
            icon={Lock}
            placeholder="Kamida 6 ta belgi"
            autoComplete="new-password"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
          />
          {form.password && (
            <div className="mt-2 flex items-center gap-3">
              <div className="flex flex-1 gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors', i < Math.max(1, strength) ? STRENGTH[strength].color : 'bg-line')} />
                ))}
              </div>
              <span className={cn('text-xs font-semibold', STRENGTH[strength].text)}>{STRENGTH[strength].label}</span>
            </div>
          )}
        </div>
        <PasswordInput
          label="Parolni tasdiqlang"
          icon={Lock}
          placeholder="Parolni qayta kiriting"
          autoComplete="new-password"
          value={form.confirm}
          onChange={update('confirm')}
          error={errors.confirm}
        />
        <div>
          <Checkbox
            checked={agree}
            onChange={(v) => {
              setAgree(v)
              setErrors((er) => ({ ...er, agree: null }))
            }}
          >
            <span className="text-muted">
              <button type="button" onClick={() => setTerms(true)} className="font-semibold text-link hover:underline">
                Foydalanish shartlari
              </button>
              ga roziman
            </span>
          </Checkbox>
          {errors.agree && <p className="mt-1.5 text-xs font-medium text-danger">{errors.agree}</p>}
        </div>
        <Button type="submit" size="lg" block icon={UserPlus} loading={loading}>
          Ro‘yxatdan o‘tish
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        Hisobingiz bormi?{' '}
        <Link to="/login" className="font-semibold text-link hover:underline">
          Kirish
        </Link>
      </p>

      <Modal
        open={terms}
        onClose={() => setTerms(false)}
        title="Foydalanish shartlari"
        footer={
          <Button
            block
            onClick={() => {
              setAgree(true)
              setErrors((er) => ({ ...er, agree: null }))
              setTerms(false)
            }}
          >
            Tushundim va roziman
          </Button>
        }
      >
        <div className="space-y-3 text-sm leading-relaxed text-muted">
          <p>
            <b className="text-fg">Chatly</b> — xabar almashish, guruhlar va qo‘ng‘iroqlar uchun messenger.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Hisobingiz (email va parol) Supabase serverida saqlanadi. Parol ochiq holda saqlanmaydi.</li>
            <li>Ismingiz, username, bio va avataringiz Chatly’ning boshqa foydalanuvchilariga ko‘rinadi. Telefon raqamingiz faqat sizga ko‘rinadi.</li>
            <li>Online holatingiz va oxirgi marta qachon kirganingiz boshqa foydalanuvchilarga ko‘rinadi.</li>
            <li>Xabarlar, rasmlar va fayllar serverda saqlanadi. Ularni ilovada faqat o‘sha chat a’zolari ko‘ra oladi.</li>
            <li>Qo‘ng‘iroq paytida mikrofon (videoda kamera) ishlaydi. Ovoz va video serverda saqlanmaydi; ulanish uchun suhbatdoshingizga IP manzilingiz ma’lum bo‘lishi mumkin.</li>
            <li>Hisobingizni istalgan vaqtda Sozlamalar bo‘limida o‘chirishingiz mumkin.</li>
          </ul>
        </div>
      </Modal>
    </AuthLayout>
  )
}
