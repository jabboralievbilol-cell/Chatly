import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, LogIn, Mail } from 'lucide-react'
import AuthLayout from './AuthLayout'
import { LogoMark } from '../../components/ui/Logo'
import { Button } from '../../components/ui/Button'
import { Input, PasswordInput } from '../../components/ui/Input'
import { Checkbox } from '../../components/ui/Controls'
import { useToast } from '../../components/ui/Toast'
import { useAuth } from '../../store/auth'
import { firstName } from '../../lib/utils'

export default function LoginPage() {
  const { login } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ email: '', password: '' })
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: null }))
  }

  const submit = async (e) => {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setErrors({})
    const res = await login({ ...form, remember })
    if (!res.ok) {
      setLoading(false)
      if (res.field) setErrors({ [res.field]: res.error })
      else toast.error('Kirib bo‘lmadi', res.error)
      return
    }
    // Muvaffaqiyatli — profil yuklangach avtomatik chatlarga o‘tiladi (tugma yuklanish holatida qoladi)
    toast.success(`Xush kelibsiz, ${firstName(res.user.name)}!`, 'Tizimga muvaffaqiyatli kirdingiz')
  }

  return (
    <AuthLayout>
      <div className="mb-8">
        <LogoMark size={56} className="mb-6 lg:hidden" />
        <h1 className="text-3xl font-extrabold tracking-tight">Xush kelibsiz!</h1>
        <p className="mt-2 text-muted">Davom etish uchun hisobingizga kiring</p>
      </div>

      <form onSubmit={submit} noValidate className="space-y-4">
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
          autoFocus
        />
        <PasswordInput
          label="Parol"
          icon={Lock}
          placeholder="••••••••"
          autoComplete="current-password"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
        />
        <div className="flex items-center justify-between gap-3">
          <Checkbox checked={remember} onChange={setRemember}>
            Meni eslab qol
          </Checkbox>
          <button
            type="button"
            onClick={() => toast.info('Parolni tiklash', 'Email orqali parol tiklash hozircha yoqilmagan. Yangi hisob yarating yoki administratorga murojaat qiling.')}
            className="text-sm font-semibold text-link hover:underline"
          >
            Parolni unutdingizmi?
          </button>
        </div>
        <Button type="submit" size="lg" block icon={LogIn} loading={loading}>
          Kirish
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        Hisobingiz yo‘qmi?{' '}
        <Link to="/register" className="font-semibold text-link hover:underline">
          Ro‘yxatdan o‘ting
        </Link>
      </p>
    </AuthLayout>
  )
}
