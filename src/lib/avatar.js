// Avatar qiymati oddiy satr sifatida saqlanadi:
//   "gradient:<index>:<ikonka>" – guruh avatari (GROUP_ICONS)
//   "data:image/..."            – foydalanuvchi yuklagan rasm
//   ""                          – rasm yo‘q: ism bosh harflari ko‘rsatiladi
import {
  BookOpen,
  Briefcase,
  Clapperboard,
  CodeXml,
  Coffee,
  Flame,
  Gamepad2,
  GraduationCap,
  Heart,
  House,
  Leaf,
  MessageCircle,
  Music,
  Palette,
  Pizza,
  Plane,
  Rocket,
  Star,
  Trophy,
  Volleyball,
} from 'lucide-react'

/** Eski versiyadagi multfilm avatarlar ("dicebear:...") endi yo‘q — ular o‘rniga bosh harflar chiqadi */
export const cleanAvatar = (value) => (!value || value.startsWith('dicebear:') ? '' : value)

export const GROUP_GRADIENTS = [
  ['#3fb0d0', '#6366f1'],
  ['#f472b6', '#f59e0b'],
  ['#34d399', '#0ea5e9'],
  ['#a78bfa', '#ec4899'],
  ['#f97316', '#ef4444'],
  ['#22d3ee', '#10b981'],
  ['#818cf8', '#c084fc'],
  ['#fb7185', '#fbbf24'],
]

/** `emoji` — oldingi versiyada saqlangan guruh avatarlarini tanish uchun */
export const GROUP_ICONS = [
  { id: 'chat', label: 'Suhbat', icon: MessageCircle, emoji: '💬' },
  { id: 'code', label: 'Dasturlash', icon: CodeXml, emoji: '💻' },
  { id: 'home', label: 'Uy', icon: House, emoji: '🏡' },
  { id: 'study', label: 'O‘qish', icon: GraduationCap, emoji: '🎓' },
  { id: 'sport', label: 'Sport', icon: Volleyball, emoji: '⚽' },
  { id: 'game', label: 'O‘yin', icon: Gamepad2, emoji: '🎮' },
  { id: 'music', label: 'Musiqa', icon: Music, emoji: '🎵' },
  { id: 'travel', label: 'Sayohat', icon: Plane, emoji: '✈️' },
  { id: 'book', label: 'Kitob', icon: BookOpen, emoji: '📚' },
  { id: 'food', label: 'Ovqat', icon: Pizza, emoji: '🍕' },
  { id: 'rocket', label: 'Startap', icon: Rocket, emoji: '🚀' },
  { id: 'heart', label: 'Yurak', icon: Heart, emoji: '❤️' },
  { id: 'star', label: 'Yulduz', icon: Star, emoji: '🌟' },
  { id: 'work', label: 'Ish', icon: Briefcase, emoji: '💼' },
  { id: 'design', label: 'Dizayn', icon: Palette, emoji: '🎨' },
  { id: 'fire', label: 'Olov', icon: Flame, emoji: '🔥' },
  { id: 'coffee', label: 'Kofe', icon: Coffee, emoji: '☕' },
  { id: 'film', label: 'Kino', icon: Clapperboard, emoji: '🎬' },
  { id: 'trophy', label: 'G‘alaba', icon: Trophy, emoji: '🏆' },
  { id: 'nature', label: 'Tabiat', icon: Leaf, emoji: '🌿' },
]

/** "gradient:1:code" yoki eski "gradient:1:💻" → ikonka */
export const groupIconOf = (value = '') => {
  const key = value.split(':').slice(2).join(':')
  return GROUP_ICONS.find((g) => g.id === key || g.emoji === key) ?? GROUP_ICONS[0]
}

export const gradientAvatar = (index, iconId) => `gradient:${index}:${iconId}`

/** Avatar satrini ko‘rsatish uchun obyektga aylantiradi */
export function resolveAvatar(value) {
  if (!value || typeof value !== 'string') return { kind: 'none' }
  if (value.startsWith('data:image/')) return { kind: 'img', src: value }
  if (value.startsWith('gradient:')) {
    const idx = value.split(':')[1]
    return { kind: 'gradient', colors: GROUP_GRADIENTS[Number(idx) % GROUP_GRADIENTS.length], icon: groupIconOf(value).icon }
  }
  return { kind: 'none' }
}
