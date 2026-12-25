// Umumiy yordamchi funksiyalar: klasslar, ID, vaqt formatlash va h.k.

export function cn(...args) {
  return args.flat(Infinity).filter(Boolean).join(' ')
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** UUID v4 (crypto.randomUUID faqat https/localhost’da bor, getRandomValues esa hamma joyda) */
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export const clamp = (n, min, max) => Math.min(Math.max(n, min), max)

export function hashString(str = '') {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** Kichik harf + apostroflarni bir xillashtirish (uzunlik o‘zgarmaydi) */
export const fold = (str = '') => String(str).toLowerCase().replace(/[‘’ʻʼ`´]/g, "'")

/** Qidiruv uchun matnni normallashtirish (o‘ / o' / oʻ bir xil bo‘lishi uchun) */
export function normalize(str = '') {
  return fold(str).trim()
}

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}

export const firstName = (name = '') => name.trim().split(/\s+/)[0] || name

export const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// ---------------- Vaqt va sana ----------------

export const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
export const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba']
export const WEEKDAYS_SHORT = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const pad = (n) => String(n).padStart(2, '0')

function startOfDay(ts) {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Necha kun oldin (kalendar bo‘yicha): 0 = bugun, 1 = kecha */
export const daysAgo = (ts) => Math.round((startOfDay(Date.now()) - startOfDay(ts)) / DAY)

export function formatTime(ts) {
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function dayMonth(ts) {
  const d = new Date(ts)
  const base = `${d.getDate()}-${MONTHS[d.getMonth()]}`
  return d.getFullYear() === new Date().getFullYear() ? base : `${base}, ${d.getFullYear()}`
}

/** Chatlar ro‘yxatidagi vaqt: 14:32 / Kecha / Du / 12.03.25 */
export function formatListTime(ts) {
  if (!ts) return ''
  const diff = daysAgo(ts)
  if (diff === 0) return formatTime(ts)
  if (diff === 1) return 'Kecha'
  if (diff < 7) return WEEKDAYS_SHORT[new Date(ts).getDay()]
  const d = new Date(ts)
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`
}

/** Xabarlar orasidagi sana ajratgichi */
export function formatDayLabel(ts) {
  const diff = daysAgo(ts)
  if (diff === 0) return 'Bugun'
  if (diff === 1) return 'Kecha'
  if (diff < 7) return WEEKDAYS[new Date(ts).getDay()]
  return dayMonth(ts)
}

export function formatDate(ts) {
  const d = new Date(ts)
  return `${d.getDate()}-${MONTHS[d.getMonth()]}, ${d.getFullYear()}`
}

export function formatLastSeen(ts) {
  if (!ts) return 'yaqinda'
  const mins = Math.floor((Date.now() - ts) / MINUTE)
  if (mins < 1) return 'hozirgina'
  if (mins < 60) return `${mins} daqiqa oldin`
  const diff = daysAgo(ts)
  if (diff === 0) return `${Math.floor(mins / 60)} soat oldin`
  if (diff === 1) return `kecha ${formatTime(ts)} da`
  return dayMonth(ts)
}

export function formatCallTime(ts) {
  const diff = daysAgo(ts)
  if (diff === 0) return `Bugun, ${formatTime(ts)}`
  if (diff === 1) return `Kecha, ${formatTime(ts)}`
  return `${dayMonth(ts)}, ${formatTime(ts)}`
}

export function formatDuration(sec = 0) {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// ---------------- Xabarlar ----------------

/** Faqat emoji’dan iborat qisqa xabar (katta qilib ko‘rsatish uchun) */
export function bigEmojiCount(text) {
  if (!text) return 0
  const t = text.replace(/\s/g, '')
  if (!t || t.length > 24 || /[0-9#*]/.test(t)) return 0
  if (!/^(\p{Extended_Pictographic}|\p{Emoji_Component}|‍|️)+$/u.test(t)) return 0
  const count = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(t)].length : Array.from(t).length
  return count <= 3 ? count : 0
}

export function callText(call) {
  if (!call) return 'Qo‘ng‘iroq'
  const kind = call.video ? 'video qo‘ng‘iroq' : 'qo‘ng‘iroq'
  switch (call.status) {
    case 'answered':
      return call.direction === 'incoming' ? `Kiruvchi ${kind}` : `Chiquvchi ${kind}`
    case 'missed':
      return `O‘tkazib yuborilgan ${kind}`
    case 'no_answer':
      return `Javobsiz ${kind}`
    case 'declined':
      return `Rad etilgan ${kind}`
    case 'cancelled':
      return `Bekor qilingan ${kind}`
    default:
      return kind
  }
}

export function messagePreview(m) {
  if (!m) return ''
  if (m.type === 'call') return callText(m.call)
  if (m.type === 'system') return m.text
  if (m.attachment?.kind === 'image') return m.text ? `Rasm: ${m.text}` : 'Rasm'
  if (m.attachment?.kind === 'file') return `Fayl: ${m.attachment.name}`
  return m.text
}

/** Matndagi havolalarni ajratish */
export const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)"'\]])/g

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Eski brauzerlar / xavfsiz bo‘lmagan kontekst uchun zaxira usul
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

export function downloadUrl(href, filename = '') {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** Telegram uslubidagi ism ranglari (guruhlarda) */
const NAME_COLORS = ['#e17076', '#7bc862', '#65aadd', '#a695e7', '#ee7aae', '#3fb7b9', '#faa774', '#6c8ef5']
export const nameColor = (id = '') => NAME_COLORS[hashString(id) % NAME_COLORS.length]
