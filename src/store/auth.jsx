import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { remove } from './storage'
import { cleanAvatar } from '../lib/avatar'
import { isSupabaseConfigured, setRememberSession, supabase } from '../lib/supabase'

/*
 * Autentifikatsiya — Supabase Auth (email + parol, email tasdiqlashsiz).
 *
 * • Hisob (email, parol) — Supabase Auth.
 * • Ochiq profil (ism, username, bio, avatar) — public.chatly_profiles jadvali (supabase/schema.sql).
 * • Telefon raqam — shaxsiy, faqat user_metadata’da saqlanadi (boshqalarga ko‘rinmaydi).
 * Jadval hali yaratilmagan bo‘lsa ham kirish/ro‘yxatdan o‘tish ishlaydi — profil user_metadata’dan olinadi.
 */

const PROFILE_TABLE = 'chatly_profiles'
const PROFILE_COLUMNS = 'id, username, name, bio, avatar, created_at'

export const SCHEMA_HINT = 'Supabase’da Chatly jadvallari topilmadi. supabase/schema.sql faylini Dashboard → SQL Editor’da ishga tushiring.'
const CONFIG_ERROR = 'Supabase sozlanmagan: .env.local faylini tekshiring.'
const NETWORK_ERROR = 'Server bilan bog‘lanib bo‘lmadi. Internet aloqasini tekshiring.'

// ---------- Validatsiya ----------

export const cleanUsername = (u = '') => u.trim().replace(/^@/, '').toLowerCase()
export const cleanEmail = (e = '') => e.trim().toLowerCase()

export function validateUsername(username) {
  if (!username) return 'Username kiriting'
  if (username.length < 3) return 'Username kamida 3 ta belgidan iborat bo‘lsin'
  if (username.length > 24) return 'Username 24 ta belgidan oshmasin'
  if (!/^[a-z0-9_]+$/.test(username)) return 'Faqat lotin harflari, raqamlar va "_" ishlatish mumkin'
  return null
}

export function validateEmail(email) {
  if (!email) return 'Email kiriting'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Email manzili noto‘g‘ri'
  return null
}

export function validatePassword(password) {
  if (!password) return 'Parol kiriting'
  if (password.length < 6) return 'Parol kamida 6 ta belgidan iborat bo‘lsin'
  return null
}

// ---------- Xatolarni o‘zbekchaga o‘girish ----------

/** PGRST205 — jadval yo‘q, PGRST202 — funksiya yo‘q (schema.sql ishga tushirilmagan) */
export const isMissingSchema = (error) => ['PGRST205', 'PGRST202', '42P01', '42883'].includes(error?.code)

export const isNetworkError = (error) =>
  error?.name === 'AuthRetryableFetchError' || error?.status === 0 || /failed to fetch|networkerror|load failed/i.test(error?.message ?? '')

/** Supabase Auth xatosi → { field?, error } */
function authError(error, field) {
  if (isNetworkError(error)) return { error: NETWORK_ERROR }
  switch (error?.code) {
    case 'invalid_credentials':
      return { field: field ?? 'password', error: 'Email yoki parol noto‘g‘ri' }
    case 'user_already_exists':
    case 'email_exists':
      return { field: 'email', error: 'Bu email bilan hisob allaqachon mavjud' }
    case 'email_address_invalid':
      return { field: 'email', error: 'Bu email manzilini ishlatib bo‘lmaydi' }
    case 'weak_password':
      return { field: field ?? 'password', error: 'Parol juda oddiy — harf, raqam va belgilarni aralashtiring' }
    case 'same_password':
      return { field: field ?? 'next', error: 'Yangi parol eskisidan farq qilishi kerak' }
    case 'email_not_confirmed':
      return { field: 'email', error: 'Email tasdiqlanmagan. Supabase’da "Confirm email" sozlamasini o‘chiring.' }
    case 'signup_disabled':
      return { error: 'Yangi ro‘yxatdan o‘tish vaqtincha yopilgan' }
    case 'email_provider_disabled':
      return { error: 'Email orqali kirish Supabase’da o‘chirilgan' }
    case 'user_banned':
      return { error: 'Bu hisob bloklangan' }
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return { error: 'Juda ko‘p urinish bo‘ldi. Birozdan so‘ng qayta urinib ko‘ring.' }
    case 'unexpected_failure':
      return { error: 'Serverda kutilmagan xato yuz berdi. Birozdan so‘ng qayta urinib ko‘ring.' }
    default:
      return { field, error: error?.message || 'Noma’lum xato' }
  }
}

/** PostgREST (jadval/funksiya) xatosi → matn */
export function dbError(error) {
  if (isNetworkError(error)) return NETWORK_ERROR
  if (isMissingSchema(error)) return SCHEMA_HINT
  if (error?.code === '42501' && /^(new row|permission)/.test(error.message)) return 'Bu amalga ruxsatingiz yo‘q'
  if (error?.code === '23514') return 'Ma’lumotlar talabga mos emas (juda uzun yoki noto‘g‘ri format)'
  return error?.message || 'Noma’lum xato'
}

// ---------- Profil ----------

const fallbackUsername = (id) => `user_${id.replace(/-/g, '').slice(0, 8)}`

/** Supabase foydalanuvchisidan (user_metadata) boshlang‘ich profil */
function baseProfile(authUser) {
  const meta = authUser.user_metadata ?? {}
  const email = authUser.email ?? ''
  const metaUsername = cleanUsername(meta.username ?? '')
  const username = validateUsername(metaUsername) ? fallbackUsername(authUser.id) : metaUsername
  return {
    id: authUser.id,
    email,
    name: (meta.name || meta.full_name || email.split('@')[0] || username).slice(0, 64),
    username,
    bio: meta.bio ?? '',
    phone: meta.phone ?? '',
    avatar: cleanAvatar(meta.avatar),
    createdAt: Date.parse(authUser.created_at) || Date.now(),
  }
}

function mergeProfile(base, row) {
  if (!row || row.id !== base.id) return base
  return {
    ...base,
    name: row.name || base.name,
    username: row.username,
    bio: row.bio ?? '',
    avatar: cleanAvatar(row.avatar) || base.avatar,
    createdAt: Date.parse(row.created_at) || base.createdAt,
  }
}

/** @returns {Promise<{ row: object|null, schema: boolean|null }>} schema: false — jadval yo‘q, null — aniqlab bo‘lmadi */
async function loadProfileRow(authUser) {
  const { data, error } = await supabase.from(PROFILE_TABLE).select(PROFILE_COLUMNS).eq('id', authUser.id).maybeSingle()
  if (error) {
    if (isMissingSchema(error)) return { row: null, schema: false }
    console.warn('[Chatly] Profilni yuklab bo‘lmadi:', error)
    return { row: null, schema: null }
  }
  if (data) return { row: data, schema: true }

  // Profil yo‘q (masalan, hisob jadvaldan oldin yaratilgan) — o‘zimiz yaratamiz
  const base = baseProfile(authUser)
  const insert = (username) =>
    supabase.from(PROFILE_TABLE).insert({ id: authUser.id, username, name: base.name, avatar: base.avatar || null }).select(PROFILE_COLUMNS).single()
  let res = await insert(base.username)
  if (res.error?.code === '23505') res = await insert(`${base.username.slice(0, 19)}_${authUser.id.slice(0, 4)}`)
  if (res.error) {
    console.warn('[Chatly] Profil yaratib bo‘lmadi:', res.error)
    return { row: null, schema: true }
  }
  return { row: res.data, schema: true }
}

/** Username bo‘shmi? true / false, aniqlab bo‘lmasa null (masalan, schema.sql ishga tushirilmagan) */
export async function isUsernameAvailable(username) {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('chatly_username_available', { p_username: username })
  if (error) {
    if (!isMissingSchema(error)) console.warn('[Chatly] Username tekshirilmadi:', error)
    return null
  }
  return data === true
}

// ---------- Provider ----------

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null)
  const [initialized, setInitialized] = useState(!isSupabaseConfigured)
  const [profile, setProfile] = useState(null)
  const [profileFor, setProfileFor] = useState(null)
  const [schemaReady, setSchemaReady] = useState(null)
  const authUserRef = useRef(null)
  authUserRef.current = authUser

  // Sessiyani tiklash va o‘zgarishlarni kuzatish
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setAuthUser(session?.user ?? null)
      if (event === 'INITIAL_SESSION') setInitialized(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Foydalanuvchi o‘zgarganda profilni yuklash
  const userId = authUser?.id ?? null
  useEffect(() => {
    if (!userId) {
      setProfile(null)
      setProfileFor(null)
      return
    }
    let alive = true
    loadProfileRow(authUserRef.current).then(({ row, schema }) => {
      if (!alive) return
      setProfile(row)
      if (schema !== null) setSchemaReady(schema)
      setProfileFor(userId)
    })
    return () => {
      alive = false
    }
  }, [userId])

  const user = useMemo(() => (authUser ? mergeProfile(baseProfile(authUser), profile) : null), [authUser, profile])
  const ready = initialized && (!userId || profileFor === userId)

  const login = useCallback(async ({ email, password, remember = true }) => {
    if (!supabase) return { ok: false, error: CONFIG_ERROR }
    const mail = cleanEmail(email)
    const eErr = validateEmail(mail)
    if (eErr) return { ok: false, field: 'email', error: eErr }
    if (!password) return { ok: false, field: 'password', error: 'Parol kiriting' }

    setRememberSession(remember)
    const { data, error } = await supabase.auth.signInWithPassword({ email: mail, password })
    if (error) return { ok: false, ...authError(error, 'password') }
    return { ok: true, user: baseProfile(data.user) }
  }, [])

  const register = useCallback(async ({ name, username, email, password }) => {
    if (!supabase) return { ok: false, error: CONFIG_ERROR }
    const fullName = name?.trim() ?? ''
    if (!fullName) return { ok: false, field: 'name', error: 'Ismingizni kiriting' }
    const uname = cleanUsername(username)
    const uErr = validateUsername(uname)
    if (uErr) return { ok: false, field: 'username', error: uErr }
    const mail = cleanEmail(email)
    const eErr = validateEmail(mail)
    if (eErr) return { ok: false, field: 'email', error: eErr }
    const pErr = validatePassword(password)
    if (pErr) return { ok: false, field: 'password', error: pErr }
    if ((await isUsernameAvailable(uname)) === false) return { ok: false, field: 'username', error: 'Bu username band' }

    setRememberSession(true)
    const { data, error } = await supabase.auth.signUp({
      email: mail,
      password,
      options: { data: { name: fullName, username: uname } },
    })
    if (error) return { ok: false, ...authError(error, 'email') }
    if (!data.session) {
      // Supabase’da email tasdiqlash yoqilgan bo‘lsa sessiya qaytmaydi
      return {
        ok: false,
        field: 'email',
        error: 'Supabase email tasdiqlashni talab qilyapti. Dashboard → Authentication → Sign In / Providers → "Confirm email"ni o‘chiring.',
      }
    }
    return { ok: true, user: baseProfile(data.user) }
  }, [])

  // scope: 'local' — sessiya avval shu qurilmadan o‘chiriladi (internet bo‘lmasa ham chiqadi), keyin serverda bekor qilinadi
  const logout = useCallback(async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) console.warn('[Chatly] Sessiyani serverda bekor qilib bo‘lmadi:', error)
  }, [])

  const updateProfile = useCallback(
    async (patch) => {
      if (!supabase || !authUser || !user) return { ok: false, error: 'Tizimga kirilmagan' }

      const row = {}
      if ('name' in patch) {
        row.name = patch.name.trim()
        if (!row.name) return { ok: false, field: 'name', error: 'Ism bo‘sh bo‘lmasligi kerak' }
      }
      if ('username' in patch) {
        row.username = cleanUsername(patch.username)
        const err = validateUsername(row.username)
        if (err) return { ok: false, field: 'username', error: err }
      }
      if ('bio' in patch) row.bio = patch.bio.trim()
      if ('avatar' in patch) row.avatar = patch.avatar || null

      // 1) Ochiq profil — chatly_profiles
      if (Object.keys(row).length) {
        if (schemaReady === false) return { ok: false, error: SCHEMA_HINT }
        if (row.username && row.username !== user.username && (await isUsernameAvailable(row.username)) === false) {
          return { ok: false, field: 'username', error: 'Bu username band' }
        }
        const { data, error } = await supabase.from(PROFILE_TABLE).update(row).eq('id', authUser.id).select(PROFILE_COLUMNS).maybeSingle()
        if (error) {
          if (error.code === '23505') return { ok: false, field: 'username', error: 'Bu username band' }
          if (isMissingSchema(error)) setSchemaReady(false)
          return { ok: false, error: dbError(error) }
        }
        if (!data) return { ok: false, error: 'Profil topilmadi. Sahifani yangilab, qayta urinib ko‘ring.' }
        setProfile(data)
      }

      // 2) Shaxsiy ma’lumotlar (telefon) va ism/username nusxasi — user_metadata
      const meta = authUser.user_metadata ?? {}
      const metaPatch = {}
      if ('phone' in patch && patch.phone.trim() !== (meta.phone ?? '')) metaPatch.phone = patch.phone.trim()
      if (row.name && row.name !== meta.name) metaPatch.name = row.name
      if (row.username && row.username !== meta.username) metaPatch.username = row.username
      if (Object.keys(metaPatch).length) {
        const { error } = await supabase.auth.updateUser({ data: metaPatch })
        if (error) return { ok: false, ...authError(error) }
      }
      return { ok: true }
    },
    [authUser, user, schemaReady],
  )

  const changePassword = useCallback(
    async (current, next) => {
      if (!supabase || !authUser?.email) return { ok: false, error: 'Tizimga kirilmagan' }
      const err = validatePassword(next)
      if (err) return { ok: false, field: 'next', error: err }
      if (current === next) return { ok: false, field: 'next', error: 'Yangi parol eskisidan farq qilishi kerak' }

      // Joriy parolni tekshirish
      const check = await supabase.auth.signInWithPassword({ email: authUser.email, password: current })
      if (check.error) {
        return check.error.code === 'invalid_credentials'
          ? { ok: false, field: 'current', error: 'Joriy parol noto‘g‘ri' }
          : { ok: false, ...authError(check.error, 'current') }
      }
      const { error } = await supabase.auth.updateUser({ password: next })
      if (error) return { ok: false, ...authError(error, 'next') }
      return { ok: true }
    },
    [authUser],
  )

  const deleteAccount = useCallback(async () => {
    if (!supabase || !authUser) return { ok: false, error: 'Tizimga kirilmagan' }
    const { error } = await supabase.rpc('chatly_delete_own_account')
    if (error) {
      if (error.code === '23503') return { ok: false, error: 'Hisobni o‘chirib bo‘lmadi: unga boshqa jadvallardagi ma’lumotlar bog‘langan.' }
      return { ok: false, error: dbError(error) }
    }
    remove(`local:${authUser.id}`)
    await supabase.auth.signOut({ scope: 'local' })
    return { ok: true }
  }, [authUser])

  const value = useMemo(
    () => ({ user, ready, initialized, schemaReady, login, register, logout, updateProfile, changePassword, deleteAccount }),
    [user, ready, initialized, schemaReady, login, register, logout, updateProfile, changePassword, deleteAccount],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
