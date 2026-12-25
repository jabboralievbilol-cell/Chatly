import { createClient } from '@supabase/supabase-js'

/*
 * Supabase client.
 * Kalitlar .env.local faylidan olinadi (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY).
 * Publishable kalit frontendda ishlatish uchun mo‘ljallangan — ma’lumotlar RLS bilan himoyalanadi.
 */

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export const isSupabaseConfigured = Boolean(url && key)

const REMEMBER_KEY = 'chatly:remember'

function safe(fn, fallback = null) {
  try {
    return fn()
  } catch {
    return fallback
  }
}

/** "Meni eslab qol": true — sessiya localStorage’da (brauzer yopilsa ham saqlanadi), false — faqat shu tab uchun (sessionStorage) */
export function setRememberSession(remember) {
  safe(() => localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0'))
}

const shouldRemember = () => safe(() => localStorage.getItem(REMEMBER_KEY)) !== '0'

const authStorage = {
  getItem: (k) => safe(() => localStorage.getItem(k) ?? sessionStorage.getItem(k)),
  setItem: (k, v) =>
    safe(() => {
      const [keep, drop] = shouldRemember() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
      keep.setItem(k, v)
      drop.removeItem(k)
    }),
  removeItem: (k) =>
    safe(() => {
      localStorage.removeItem(k)
      sessionStorage.removeItem(k)
    }),
}

/** Kanalga hozir yuborsa bo‘ladimi (aks holda kutubxona REST’ga o‘tib, ogohlantirish chiqaradi) */
export const canSend = (channel) => channel?.state === 'joined' && supabase.realtime.isConnected()

// Oyna yopilayotganda tokenni so‘rab o‘tirishga vaqt yo‘q — u doim tayyor turadi
let accessToken = null

/** Oyna yopilayotganda ham yetib boradigan RPC so‘rovi (keepalive) */
export function rpcOnExit(fn, args) {
  if (!accessToken) return
  fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: key, authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  }).catch(() => {})
}

export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
        // HashRouter ishlatilgani uchun URL’dagi #… ni token deb o‘qimasin
        detectSessionInUrl: false,
      },
    })
  : null

supabase?.auth.onAuthStateChange((_, session) => {
  accessToken = session?.access_token ?? null
})
