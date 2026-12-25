// Supabase qatorlarini ilova ishlatadigan ko‘rinishga o‘girish (sof funksiyalar)
import { cleanAvatar } from '../lib/avatar'
import { firstName } from '../lib/utils'

export const DELETED_USER = 'O‘chirilgan akkaunt'

const ms = (iso) => (iso ? Date.parse(iso) : 0)

export function toProfile(row) {
  return {
    id: row.id,
    name: row.name || row.username,
    username: row.username,
    bio: row.bio ?? '',
    avatar: cleanAvatar(row.avatar),
    createdAt: ms(row.created_at),
    lastSeen: ms(row.last_seen_at),
  }
}

export function toMember(row) {
  return { role: row.role, lastReadAt: ms(row.last_read_at) }
}

export function toMySettings(row) {
  return {
    role: row.role,
    lastReadAt: ms(row.last_read_at),
    clearedAt: ms(row.cleared_at),
    hidden: !!row.hidden,
    pinned: !!row.pinned,
    muted: !!row.muted,
  }
}

/** chatly_chat_json() natijasi → chat (xabarlarsiz) */
export function toChat(row) {
  return {
    id: row.id,
    type: row.type,
    name: row.name ?? '',
    description: row.description ?? '',
    avatar: row.avatar ?? '',
    privateKey: row.private_key,
    createdAt: ms(row.created_at),
    me: toMySettings(row.me),
    members: Object.fromEntries((row.members ?? []).map((m) => [m.user_id, toMember(m)])),
    unread: row.unread ?? 0,
  }
}

/**
 * Qo‘ng‘iroq natijasi ikki tomonda ikki xil ko‘rinadi:
 * javobsiz qo‘ng‘iroq chaqiruvchida "Javobsiz", ikkinchi tomonda "O‘tkazib yuborilgan".
 */
function callStatus(raw, outgoing) {
  if (raw === 'answered' || raw === 'declined') return raw
  if (!outgoing) return 'missed'
  return raw === 'cancelled' ? 'cancelled' : 'no_answer'
}

export function toMessage(row, meId) {
  const mine = row.sender_id === meId
  return {
    id: row.id,
    chatId: row.chat_id,
    from: row.kind === 'system' ? 'system' : mine ? 'me' : (row.sender_id ?? 'deleted'),
    senderId: row.sender_id ?? null,
    type: row.kind === 'text' ? undefined : row.kind,
    text: row.text ?? '',
    meta: row.meta ?? null,
    at: row.created_at,
    createdAt: ms(row.created_at),
    replyTo: row.reply_to ?? null,
    reply: row.reply ? toMessage(row.reply, meId) : null,
    attachment: row.attachment ?? null,
    reactions: (row.reactions ?? []).map((r) => ({ emoji: r.emoji, by: r.user_id === meId ? 'me' : r.user_id })),
    edited: !!row.edited_at,
    call:
      row.kind === 'call'
        ? {
            video: !!row.meta?.video,
            direction: mine ? 'outgoing' : 'incoming',
            status: callStatus(row.meta?.status, mine),
            duration: row.meta?.duration ?? 0,
          }
        : undefined,
  }
}

/** Vaqt bo‘yicha; bir millisekundga to‘g‘ri kelganlarini serverning mikrosekundi ajratadi */
export const byTime = (a, b) => a.createdAt - b.createdAt || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)

/** Tugagan qo‘ng‘iroq → "Qo‘ng‘iroqlar" bo‘limidagi yozuv */
export function toCallRecord(row, meId) {
  const outgoing = row.caller_id === meId
  const answered = !!row.answered_at
  return {
    id: row.id,
    chatId: row.chat_id,
    contactId: outgoing ? row.callee_id : row.caller_id,
    video: row.video,
    direction: outgoing ? 'outgoing' : 'incoming',
    status: callStatus(answered ? 'answered' : row.status, outgoing),
    duration: answered ? Math.max(1, Math.round((ms(row.ended_at) - ms(row.answered_at)) / 1000)) : 0,
    at: ms(row.created_at),
  }
}

export const isCallOver = (row) => row.status !== 'ringing' && row.status !== 'accepted'

function listNames(names) {
  if (names.length <= 3) return names.join(', ')
  return `${names.slice(0, 3).join(', ')} va yana ${names.length - 3} kishi`
}

/** Tizim xabari matni — o‘qiyotgan odamga moslab ("Siz …") */
export function systemText(m, meId, profiles) {
  const nameOf = (id) => (profiles[id] ? firstName(profiles[id].name) : DELETED_USER)
  const users = m.meta?.users ?? []
  const byMe = m.senderId === meId
  switch (m.meta?.action) {
    case 'created':
      return byMe ? `Siz «${m.meta.name}» guruhini yaratdingiz` : `${nameOf(m.senderId)} «${m.meta.name}» guruhini yaratdi`
    case 'added': {
      const others = users.filter((id) => id !== meId).map(nameOf)
      if (!users.includes(meId)) return `${listNames(others)} guruhga qo‘shildi`
      return others.length ? `Siz va ${listNames(others)} guruhga qo‘shildi` : 'Siz guruhga qo‘shildingiz'
    }
    case 'removed':
      return `${listNames(users.map(nameOf))} guruhdan chiqarildi`
    case 'left':
      return `${listNames(users.map(nameOf))} guruhdan chiqdi`
    case 'renamed':
      return `Guruh nomi «${m.meta.name}» ga o‘zgartirildi`
    case 'photo':
      return 'Guruh rasmi yangilandi'
    default:
      return m.text
  }
}
