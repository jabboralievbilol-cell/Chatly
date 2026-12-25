import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { load, remove, save } from './storage'
import { useSettings } from './settings'
import { dbError, isMissingSchema, useAuth } from './auth'
import { byTime, isCallOver, systemText, toCallRecord, toChat, toMember, toMessage, toMySettings, toProfile } from './model'
import { useToast } from '../components/ui/Toast'
import { ServerProblem, Splash } from '../components/ui/Splash'
import { canSend, supabase } from '../lib/supabase'
import { removeFiles, uploadAttachment } from '../lib/files'
import { sounds } from '../lib/sound'
import { firstName, messagePreview, uuid } from '../lib/utils'

/*
 * Chatly ma’lumotlar ombori — Supabase (supabase/schema.sql).
 *
 *  • Ochilganda hammasi chatly_bootstrap() orqali bir so‘rovda keladi.
 *  • Keyingi o‘zgarishlar Realtime orqali jonli keladi (yopiq kanallar, RLS bilan).
 *  • Yuborilgan xabar darhol ko‘rinadi (pending), server tasdiqlagach joyiga tushadi.
 *  • Shu brauzerda faqat qoralamalar va so‘nggi emojilar saqlanadi.
 */

const ChatContext = createContext(null)
export const useChat = () => useContext(ChatContext)

const PAGE = 50
const BOOT_PAGE = 40 // chatly_chat_json() dagi standart miqdor
const MAX_TYPING_CHANNELS = 60
const EMPTY = { profiles: {}, contacts: {}, chats: {}, messages: {}, more: {}, calls: {} }

const omit = (obj, key) => {
  if (!(key in obj)) return obj
  const { [key]: _, ...rest } = obj
  return rest
}

const patchIn = (d, table, id, patch) => (d[table][id] ? { ...d, [table]: { ...d[table], [id]: { ...d[table][id], ...patch } } } : d)

/** Xabarni qo‘shadi yoki (id bo‘yicha) yangilaydi, tartibni saqlaydi */
function putMessage(d, m) {
  const list = d.messages[m.chatId] ?? []
  const old = list.find((x) => x.id === m.id)
  // Hozirgina yuborilgan rasm qayta yuklanmasin — mahalliy nusxasi qoladi
  const next = old
    ? { ...m, attachment: m.attachment && old.attachment?.src ? { ...m.attachment, src: old.attachment.src } : m.attachment, reply: m.reply ?? old.reply, reactions: m.reactions.length ? m.reactions : old.reactions }
    : m
  const rest = old ? list.filter((x) => x !== old) : list
  let i = rest.length
  while (i > 0 && byTime(rest[i - 1], next) > 0) i--
  return { ...d, messages: { ...d.messages, [m.chatId]: [...rest.slice(0, i), next, ...rest.slice(i)] } }
}

const mapMessage = (d, chatId, id, fn) => ({
  ...d,
  messages: { ...d.messages, [chatId]: (d.messages[chatId] ?? []).map((m) => (m.id === id ? fn(m) : m)) },
})

const dropChat = (d, id) => ({ ...d, chats: omit(d.chats, id), messages: omit(d.messages, id), more: omit(d.more, id) })

/**
 * Serverdan kelgan chatni mavjud holatga qo‘shadi.
 * `since` — so‘rov yuborilgan vaqt: undan keyin jonli kelgan xabarlar o‘chib ketmasligi kerak.
 */
function mergeChat(d, row, meId, since) {
  const chat = toChat(row)
  const page = row.messages.map((m) => toMessage(m, meId)).reverse()
  const full = page.length >= BOOT_PAGE
  const old = d.messages[chat.id] ?? []
  const ids = new Set(page.map((m) => m.id))
  const overlap = old.some((m) => ids.has(m.id))
  const from = page[0]?.createdAt ?? 0
  const older = full && overlap ? old.filter((m) => !ids.has(m.id) && m.createdAt < from && !m.pending) : []
  const fresh = old.filter((m) => !ids.has(m.id) && (m.pending || m.failed || m.seenAt > since))
  const local = new Map(old.filter((m) => m.attachment?.src).map((m) => [m.id, m.attachment.src]))
  const merged = [...older, ...page.map((m) => (local.has(m.id) ? { ...m, attachment: { ...m.attachment, src: local.get(m.id) } } : m)), ...fresh].sort(byTime)
  return {
    ...d,
    chats: { ...d.chats, [chat.id]: chat },
    messages: { ...d.messages, [chat.id]: merged },
    more: { ...d.more, [chat.id]: older.length ? (d.more[chat.id] ?? true) : full },
  }
}

export function ChatProvider({ user, children }) {
  const meId = user.id
  const navigate = useNavigate()
  const toast = useToast()
  const { settings } = useSettings()
  const { logout } = useAuth()

  const [data, setData] = useState(EMPTY)
  const [status, setStatus] = useState('loading') // loading | ready | schema | error
  const [problem, setProblem] = useState('')
  const [online, setOnline] = useState(() => new Set())
  const [subscribed, setSubscribed] = useState(true)
  const [offline, setOffline] = useState(() => !navigator.onLine)
  const connected = subscribed && !offline
  const [typing, setTyping] = useState({}) // { [chatId]: userId }
  const [activeChatId, setActiveChatIdState] = useState(null)
  const [local, setLocal] = useState(() => ({ drafts: {}, recentEmojis: [], ...load(`local:${meId}`, {}) }))

  // Ref’lar — hodisa ishlovchilari doim eng so‘nggi qiymatni o‘qishi uchun
  const dataRef = useRef(data)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const activeRef = useRef(null)
  const readyRef = useRef(false)
  const typingTimers = useRef({})
  const typingChannels = useRef(new Map())
  const typingSentAt = useRef({})
  const queues = useRef({})
  const readTimers = useRef({})
  const asked = useRef(new Set()) // so‘ralgan profillar
  const loadingOlder = useRef(new Set())
  const leaving = useRef(new Set())
  const callListeners = useRef(new Set())

  const update = useCallback((fn) => {
    dataRef.current = fn(dataRef.current)
    setData(dataRef.current)
  }, [])

  const fail = useCallback((title, error) => toast.error(title, dbError(error)), [toast])

  useEffect(() => {
    save(`local:${meId}`, local)
  }, [meId, local])

  // Oldingi versiyada brauzerda saqlangan namuna chatlar endi kerak emas
  useEffect(() => remove(`data:${meId}`), [meId])

  // =====================================================================
  //                         SERVERDAN O‘QISH
  // =====================================================================

  const addProfiles = useCallback(
    (rows) => {
      if (rows?.length) update((d) => ({ ...d, profiles: { ...d.profiles, ...Object.fromEntries(rows.map((r) => [r.id, toProfile(r)])) } }))
    },
    [update],
  )

  /** Hali noma’lum odamlarning profilini yuklash (masalan, guruhdan chiqib ketgan muallif) */
  const ensureProfiles = useCallback(
    async (ids) => {
      const missing = [...new Set(ids)].filter((id) => id && id !== meId && !dataRef.current.profiles[id] && !asked.current.has(id))
      if (!missing.length) return
      missing.forEach((id) => asked.current.add(id))
      const { data: rows, error } = await supabase.from('chatly_profiles').select('id, username, name, bio, avatar, created_at, last_seen_at').in('id', missing)
      if (error) missing.forEach((id) => asked.current.delete(id))
      else addProfiles(rows)
    },
    [meId, addProfiles],
  )

  const peopleIn = (chatId) => {
    const d = dataRef.current
    return [
      ...Object.keys(d.chats[chatId]?.members ?? {}),
      ...(d.messages[chatId] ?? []).flatMap((m) => [m.senderId, ...(m.meta?.users ?? []), ...m.reactions.map((r) => (r.by === 'me' ? null : r.by))]),
    ]
  }

  const boot = useCallback(async () => {
    const since = Date.now()
    const { data: d, error } = await supabase.rpc('chatly_bootstrap')
    if (error) {
      if (readyRef.current) return // eski holat ko‘rinib turadi, keyingi ulanishda yangilanadi
      setProblem(dbError(error))
      setStatus(isMissingSchema(error) ? 'schema' : 'error')
      return
    }
    update((cur) => {
      let next = {
        ...cur,
        profiles: { ...cur.profiles, ...Object.fromEntries(d.profiles.map((r) => [r.id, toProfile(r)])) },
        contacts: Object.fromEntries(d.contacts.map((c) => [c.id, Date.parse(c.created_at)])),
        calls: Object.fromEntries(d.calls.map((c) => [c.id, c])),
      }
      const known = new Set(d.chats.map((c) => c.id))
      for (const id of Object.keys(cur.chats)) if (!known.has(id)) next = dropChat(next, id)
      for (const row of d.chats) next = mergeChat(next, row, meId, since)
      const open = activeRef.current
      if (open && next.chats[open] && !document.hidden) next = patchIn(next, 'chats', open, { unread: 0 })
      return next
    })
    readyRef.current = true
    setStatus('ready')
    ensureProfiles(d.chats.flatMap((c) => peopleIn(c.id)))
    d.calls.filter((c) => c.status === 'ringing').forEach((c) => callListeners.current.forEach((fn) => fn(c)))
  }, [meId, update, ensureProfiles])

  const loadChat = useCallback(
    async (chatId) => {
      const since = Date.now()
      const { data: row, error } = await supabase.rpc('chatly_chat_json', { p_chat: chatId })
      if (error || !row) return null
      update((d) => mergeChat(d, row, meId, since))
      await ensureProfiles(peopleIn(chatId))
      return row
    },
    [meId, update, ensureProfiles],
  )

  const loadOlder = useCallback(
    async (chatId, limit = PAGE) => {
      const d = dataRef.current
      const first = d.messages[chatId]?.find((m) => !m.pending && !m.failed)
      if (!d.more[chatId] || !first || loadingOlder.current.has(chatId)) return
      loadingOlder.current.add(chatId)
      const { data: rows, error } = await supabase.rpc('chatly_messages_page', { p_chat: chatId, p_before: first.at, p_limit: limit })
      loadingOlder.current.delete(chatId)
      if (error) return
      update((cur) => {
        if (!cur.chats[chatId]) return cur
        const list = cur.messages[chatId] ?? []
        const ids = new Set(list.map((m) => m.id))
        const older = rows.map((r) => toMessage(r, meId)).filter((m) => !ids.has(m.id))
        return { ...cur, messages: { ...cur.messages, [chatId]: [...older, ...list].sort(byTime) }, more: { ...cur.more, [chatId]: rows.length >= limit } }
      })
      ensureProfiles(peopleIn(chatId))
    },
    [meId, update, ensureProfiles],
  )

  // =====================================================================
  //                       O‘QILDI / BILDIRISHNOMA
  // =====================================================================

  const isWatching = (chatId) => activeRef.current === chatId && !document.hidden

  const markRead = useCallback(
    (chatId) => {
      const d = dataRef.current
      const chat = d.chats[chatId]
      if (!chat) return
      const lastIncoming = (d.messages[chatId] ?? []).findLast((m) => m.from !== 'me')
      if (!chat.unread && !(lastIncoming && lastIncoming.createdAt > chat.me.lastReadAt)) return
      update((cur) => patchIn(cur, 'chats', chatId, { unread: 0, me: { ...cur.chats[chatId].me, lastReadAt: Math.max(Date.now(), lastIncoming?.createdAt ?? 0) } }))
      // Ketma-ket kelgan xabarlar uchun bitta so‘rov yetarli
      clearTimeout(readTimers.current[chatId])
      readTimers.current[chatId] = setTimeout(() => supabase.rpc('chatly_mark_read', { p_chat: chatId }).then(() => {}), 250)
    },
    [update],
  )

  const markAllRead = useCallback(async () => {
    update((d) => ({ ...d, chats: Object.fromEntries(Object.entries(d.chats).map(([id, c]) => [id, c.unread ? { ...c, unread: 0 } : c])) }))
    const { error } = await supabase.rpc('chatly_mark_read')
    if (error) fail('Belgilab bo‘lmadi', error)
  }, [update, fail])

  const notify = useCallback(
    (m) => {
      const s = settingsRef.current.notifications
      const d = dataRef.current
      const chat = d.chats[m.chatId]
      if (!chat || !s.enabled || chat.me.muted || m.type === 'system') return
      if (m.type === 'call' && m.call.status !== 'missed') return
      const isGroup = chat.type === 'group'
      if (isGroup && !s.groups) return
      const sender = d.profiles[m.senderId]
      const text = messagePreview(m)
      const title = isGroup ? chat.name : (sender?.name ?? 'Yangi xabar')
      const body = s.preview ? (isGroup && sender ? `${firstName(sender.name)}: ${text}` : text) : 'Yangi xabar'
      const open = () => navigateRef.current(`/chats/${m.chatId}`)
      if (s.sound) sounds.message()
      toast.message({ title, body, avatar: isGroup ? chat.avatar : sender?.avatar, onClick: open })
      if (s.desktop && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        try {
          const n = new Notification(`${title} · Chatly`, { body, tag: m.chatId })
          n.onclick = () => {
            window.focus()
            open()
          }
        } catch {
          /* ba’zi brauzerlarda ishlamaydi */
        }
      }
    },
    [toast],
  )

  const setTypingFor = useCallback((chatId, userId) => {
    clearTimeout(typingTimers.current[chatId])
    if (userId) typingTimers.current[chatId] = setTimeout(() => setTyping((t) => omit(t, chatId)), 5000)
    setTyping((t) => (userId ? { ...t, [chatId]: userId } : omit(t, chatId)))
  }, [])

  // =====================================================================
  //                         JONLI HODISALAR
  // =====================================================================

  const removeMessages = useCallback(
    (chatId, ids) => {
      const set = new Set(ids)
      update((d) =>
        d.messages[chatId]
          ? {
              ...d,
              messages: {
                ...d.messages,
                [chatId]: d.messages[chatId].filter((m) => !set.has(m.id)).map((m) => (set.has(m.replyTo) ? { ...m, replyTo: null, reply: null } : m)),
              },
            }
          : d,
      )
    },
    [update],
  )

  const onMessageInsert = useCallback(
    async (row) => {
      const mine = row.sender_id === meId
      const m = { ...toMessage(row, meId), seenAt: Date.now() }
      let chat = dataRef.current.chats[m.chatId]
      if (!chat) {
        await loadChat(m.chatId)
        chat = dataRef.current.chats[m.chatId]
        if (!chat) return
        if (!mine) notify(m)
        return
      }
      const known = dataRef.current.messages[m.chatId]?.some((x) => x.id === m.id)
      if (m.replyTo) m.reply = dataRef.current.messages[m.chatId]?.find((x) => x.id === m.replyTo) ?? null
      const watching = isWatching(m.chatId)
      update((d) => {
        const c = d.chats[m.chatId]
        return patchIn(putMessage(d, m), 'chats', m.chatId, {
          unread: mine || known || watching ? c.unread : c.unread + 1,
          me: { ...c.me, hidden: false },
        })
      })
      if (m.replyTo && !m.reply) {
        const { data: target } = await supabase.from('chatly_messages').select('id, chat_id, sender_id, kind, text, attachment, meta, created_at').eq('id', m.replyTo).maybeSingle()
        if (target) update((d) => mapMessage(d, m.chatId, m.id, (x) => ({ ...x, reply: toMessage(target, meId) })))
      }
      await ensureProfiles([m.senderId, ...(m.meta?.users ?? [])])
      if (mine || known) return
      if (m.senderId) setTypingFor(m.chatId, null)
      if (watching) markRead(m.chatId)
      else notify(m)
    },
    [meId, update, loadChat, notify, markRead, ensureProfiles, setTypingFor],
  )

  const chatOfMessage = (id) => Object.keys(dataRef.current.messages).find((cid) => dataRef.current.messages[cid].some((m) => m.id === id))

  const onEvent = useCallback(
    ({ table, eventType: type, new: row, old }) => {
      if (!readyRef.current) return // bootstrap baribir eng yangi holatni olib keladi
      if (table === 'chatly_messages') {
        if (type === 'INSERT') onMessageInsert(row)
        else if (type === 'UPDATE')
          update((d) => mapMessage(d, row.chat_id, row.id, (m) => ({ ...m, text: row.text, edited: !!row.edited_at, replyTo: row.reply_to, reply: row.reply_to ? m.reply : null })))
        else {
          const chatId = chatOfMessage(old.id)
          if (chatId) removeMessages(chatId, [old.id])
        }
      } else if (table === 'chatly_reactions') {
        const id = (row.message_id ? row : old).message_id
        const userId = (row.user_id ? row : old).user_id
        const chatId = chatOfMessage(id)
        if (!chatId) return
        const by = userId === meId ? 'me' : userId
        update((d) =>
          mapMessage(d, chatId, id, (m) => {
            const rest = m.reactions.filter((r) => r.by !== by)
            return { ...m, reactions: type === 'DELETE' ? rest : [...rest, { emoji: row.emoji, by }] }
          }),
        )
      } else if (table === 'chatly_members') {
        const { chat_id: chatId, user_id: userId } = type === 'DELETE' ? old : row
        const chat = dataRef.current.chats[chatId]
        if (type === 'INSERT') {
          if (userId === meId || !chat) loadChat(chatId)
          else {
            update((d) => patchIn(d, 'chats', chatId, { members: { ...d.chats[chatId].members, [userId]: toMember(row) } }))
            ensureProfiles([userId])
          }
        } else if (!chat) {
          return
        } else if (type === 'DELETE') {
          if (userId !== meId) update((d) => patchIn(d, 'chats', chatId, { members: omit(d.chats[chatId].members, userId) }))
          else {
            update((d) => dropChat(d, chatId))
            if (!leaving.current.has(chatId)) toast.info('Guruhdan chiqarildingiz', chat.name)
          }
        } else if (userId === meId) {
          const me = toMySettings(row)
          update((d) => {
            const last = (d.messages[chatId] ?? []).findLast((m) => m.from !== 'me')
            const seen = !last || me.lastReadAt >= last.createdAt // boshqa qurilmada o‘qilgan
            const next = patchIn(d, 'chats', chatId, { me, unread: seen ? 0 : d.chats[chatId].unread, members: { ...d.chats[chatId].members, [meId]: toMember(row) } })
            if (me.clearedAt === chat.me.clearedAt) return next
            return { ...next, messages: { ...next.messages, [chatId]: next.messages[chatId].filter((m) => m.createdAt > me.clearedAt) }, more: { ...next.more, [chatId]: false } }
          })
        } else {
          update((d) => patchIn(d, 'chats', chatId, { members: { ...d.chats[chatId].members, [userId]: toMember(row) } }))
        }
      } else if (table === 'chatly_chats') {
        if (type === 'UPDATE') update((d) => patchIn(d, 'chats', row.id, { name: row.name, description: row.description, avatar: row.avatar ?? '' }))
        else if (type === 'DELETE' && dataRef.current.chats[old.id]) {
          const { name } = dataRef.current.chats[old.id]
          update((d) => dropChat(d, old.id))
          if (!leaving.current.has(old.id)) toast.info('Guruh o‘chirildi', name)
        }
      } else if (table === 'chatly_calls' && type !== 'DELETE') {
        const hidden = row.caller_id === meId ? row.caller_hidden : row.callee_hidden
        update((d) => ({ ...d, calls: hidden ? omit(d.calls, row.id) : { ...d.calls, [row.id]: row } }))
        ensureProfiles([row.caller_id, row.callee_id])
        callListeners.current.forEach((fn) => fn(row))
      }
    },
    [meId, update, onMessageInsert, removeMessages, loadChat, ensureProfiles, toast],
  )
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent

  // ---------- Jadval o‘zgarishlarini tinglash ----------
  useEffect(() => {
    let channel = null
    let lastBoot = Date.now()
    boot()
    const resync = () => {
      lastBoot = Date.now()
      boot()
    }
    // setTimeout — StrictMode’dagi ikki martalik ishga tushishda kanal takrorlanmasin
    const start = setTimeout(() => {
      channel = supabase.channel(`chatly:user:${meId}`, { config: { private: true } })
      for (const table of ['chatly_messages', 'chatly_reactions', 'chatly_members', 'chatly_chats', 'chatly_calls']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, (e) => onEventRef.current(e))
      }
      channel
        // Tinglash haqiqatan boshlangach qayta yuklaymiz: ulanish davomida o‘tkazib yuborilganlar shu yerda qo‘shiladi
        .on('system', {}, (e) => e.extension === 'postgres_changes' && e.status === 'ok' && resync())
        .subscribe((s) => setSubscribed(s === 'SUBSCRIBED'))
    }, 0)

    const onOnline = () => {
      setOffline(false)
      resync()
    }
    const onOffline = () => setOffline(true)
    const onVisible = () => !document.hidden && Date.now() - lastBoot > 5 * 60_000 && resync()
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(start)
      if (channel) supabase.removeChannel(channel)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [meId, boot])

  // Jonli ulanish yo‘q paytda yangiliklar vaqti-vaqti bilan so‘rab turiladi
  useEffect(() => {
    if (connected) return
    const t = setInterval(() => !document.hidden && boot(), 20_000)
    return () => clearInterval(t)
  }, [connected, boot])

  // ---------- Kim online ----------
  useEffect(() => {
    let channel = null
    const touch = () => !document.hidden && supabase.rpc('chatly_touch_last_seen').then(() => {})
    const start = setTimeout(() => {
      channel = supabase.channel('chatly:online', { config: { private: true, presence: { key: meId } } })
      channel
        .on('presence', { event: 'sync' }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
        .on('presence', { event: 'leave' }, ({ key }) => update((d) => patchIn(d, 'profiles', key, { lastSeen: Date.now() })))
        .subscribe((s) => {
          if (s === 'SUBSCRIBED') channel.track({ at: Date.now() })
          else setOnline(new Set())
        })
      touch()
    }, 0)
    const beat = setInterval(touch, 60_000)
    document.addEventListener('visibilitychange', touch)
    return () => {
      clearTimeout(start)
      clearInterval(beat)
      document.removeEventListener('visibilitychange', touch)
      if (channel) supabase.removeChannel(channel)
    }
  }, [meId, update])

  // ---------- "Yozmoqda…" (har bir chatning yopiq kanali) ----------
  const typingKey = useMemo(() => {
    const at = (id) => data.messages[id]?.at(-1)?.createdAt ?? data.chats[id].createdAt
    return Object.keys(data.chats)
      .filter((id) => !data.chats[id].me.hidden)
      .sort((a, b) => at(b) - at(a))
      .slice(0, MAX_TYPING_CHANNELS)
      .sort()
      .join()
  }, [data.chats, data.messages])

  useEffect(() => {
    const start = setTimeout(() => {
      const wanted = new Set(typingKey ? typingKey.split(',') : [])
      for (const [id, ch] of typingChannels.current) {
        if (wanted.has(id)) continue
        supabase.removeChannel(ch)
        typingChannels.current.delete(id)
      }
      for (const id of wanted) {
        if (typingChannels.current.has(id)) continue
        const ch = supabase.channel(`chatly:chat:${id}`, { config: { private: true, broadcast: { self: false } } })
        ch.on('broadcast', { event: 'typing' }, ({ payload }) => {
          if (payload?.user && payload.user !== meId && dataRef.current.chats[id]?.members[payload.user]) setTypingFor(id, payload.on ? payload.user : null)
        }).subscribe()
        typingChannels.current.set(id, ch)
      }
    }, 0)
    return () => clearTimeout(start)
  }, [typingKey, meId, setTypingFor])

  useEffect(() => {
    const channels = typingChannels.current
    const timers = [typingTimers.current, readTimers.current]
    return () => {
      channels.forEach((ch) => supabase.removeChannel(ch))
      channels.clear()
      timers.forEach((t) => Object.values(t).forEach(clearTimeout))
    }
  }, [])

  const sendTyping = useCallback(
    (chatId, on) => {
      const last = typingSentAt.current[chatId] ?? 0
      if (on ? Date.now() - last < 2500 : !last) return
      typingSentAt.current[chatId] = on ? Date.now() : 0
      const ch = typingChannels.current.get(chatId)
      if (canSend(ch)) ch.send({ type: 'broadcast', event: 'typing', payload: { user: meId, on } })
    },
    [meId],
  )

  // =====================================================================
  //                              AMALLAR
  // =====================================================================

  const setActiveChat = useCallback((chatId) => {
    activeRef.current = chatId
    setActiveChatIdState(chatId)
  }, [])

  const transmit = useCallback(
    async (chatId, id) => {
      const find = () => dataRef.current.messages[chatId]?.find((m) => m.id === id)
      let m = find()
      if (!m) return
      try {
        if (m.attachment?.file) {
          const uploaded = await uploadAttachment(chatId, meId, m.attachment)
          update((d) => mapMessage(d, chatId, id, (x) => ({ ...x, attachment: { ...uploaded, src: x.attachment.src } })))
          m = find()
          if (!m) return removeFiles([uploaded.path]) // yuklanayotganda bekor qilingan
        }
        const { src: _src, ...attachment } = m.attachment ?? {}
        const { data: row, error } = await supabase
          .from('chatly_messages')
          .insert({ id, chat_id: chatId, text: m.text, attachment: m.attachment ? attachment : null, reply_to: m.replyTo })
          .select()
          .single()
        // 23505 — oldingi urinish aslida yetib borgan ekan
        if (error && error.code !== '23505') throw error
        if (row) update((d) => (d.messages[chatId]?.some((x) => x.id === id) ? putMessage(d, toMessage(row, meId)) : d))
        else update((d) => mapMessage(d, chatId, id, (x) => ({ ...x, pending: false, failed: false })))
      } catch (error) {
        update((d) => mapMessage(d, chatId, id, (x) => ({ ...x, pending: false, failed: true })))
        toast.error('Xabar yuborilmadi', /exceeded the maximum/i.test(error?.message) ? 'Fayl hajmi 20 MB dan oshmasligi kerak' : dbError(error))
      }
    },
    [meId, update, toast],
  )

  /** Xabarlar yozilgan tartibda ketadi (rasm yuklanguncha keyingisi kutadi) */
  const enqueue = useCallback(
    (chatId, id) => {
      queues.current[chatId] = (queues.current[chatId] ?? Promise.resolve()).then(() => transmit(chatId, id))
    },
    [transmit],
  )

  const sendMessage = useCallback(
    (chatId, { text = '', attachment = null, replyTo = null } = {}) => {
      const clean = text.trim()
      const chat = dataRef.current.chats[chatId]
      if (!chat || (!clean && !attachment)) return
      const last = dataRef.current.messages[chatId]?.at(-1)
      const createdAt = Math.max(Date.now(), (last?.createdAt ?? 0) + 1) // qurilma soati orqada bo‘lsa ham oxirida tursin
      const reply = replyTo ? (dataRef.current.messages[chatId]?.find((m) => m.id === replyTo) ?? null) : null
      const m = {
        id: uuid(),
        chatId,
        from: 'me',
        senderId: meId,
        text: clean,
        meta: null,
        at: new Date(createdAt).toISOString(),
        createdAt,
        replyTo,
        reply,
        attachment,
        reactions: [],
        edited: false,
        pending: true,
      }
      update((d) => putMessage(d, m))
      setLocal((l) => ({ ...l, drafts: omit(l.drafts, chatId) }))
      if (settingsRef.current.notifications.sound) sounds.sent()
      sendTyping(chatId, false)
      enqueue(chatId, m.id)
    },
    [meId, update, sendTyping, enqueue],
  )

  const retryMessage = useCallback(
    (chatId, id) => {
      update((d) => mapMessage(d, chatId, id, (m) => ({ ...m, pending: true, failed: false })))
      enqueue(chatId, id)
    },
    [update, enqueue],
  )

  const editMessage = useCallback(
    async (chatId, id, text) => {
      const clean = text.trim()
      const old = dataRef.current.messages[chatId]?.find((m) => m.id === id)
      if (!clean || !old || old.text === clean) return
      update((d) => mapMessage(d, chatId, id, (m) => ({ ...m, text: clean, edited: true })))
      const { data: rows, error } = await supabase.from('chatly_messages').update({ text: clean }).eq('id', id).select('id')
      if (error || !rows.length) {
        update((d) => mapMessage(d, chatId, id, (m) => ({ ...m, text: old.text, edited: old.edited })))
        fail('Xabar tahrirlanmadi', error ?? { message: 'Xabar topilmadi' })
      }
    },
    [update, fail],
  )

  /** O‘z xabari, guruh egasi yoki shaxsiy chat — o‘chirish mumkin (server ham shuni tekshiradi) */
  const canDelete = useCallback((m) => {
    const chat = dataRef.current.chats[m.chatId]
    return m.type !== 'system' && !m.pending && (m.from === 'me' || chat?.type === 'private' || chat?.me.role === 'owner')
  }, [])

  /** @returns {Promise<number>} o‘chirilgan xabarlar soni */
  const deleteMessages = useCallback(
    async (chatId, ids) => {
      const list = (dataRef.current.messages[chatId] ?? []).filter((m) => ids.includes(m.id) && canDelete(m))
      const unsent = list.filter((m) => m.failed).map((m) => m.id)
      const sent = list.filter((m) => !m.failed)
      removeMessages(chatId, unsent)
      if (!sent.length) return unsent.length
      const { data: rows, error } = await supabase
        .from('chatly_messages')
        .delete()
        .in(
          'id',
          sent.map((m) => m.id),
        )
        .select('id')
      if (error) {
        fail('Xabar o‘chirilmadi', error)
        return unsent.length
      }
      const gone = new Set(rows.map((r) => r.id))
      removeMessages(chatId, [...gone])
      removeFiles(sent.filter((m) => gone.has(m.id) && m.from === 'me' && m.attachment?.path).map((m) => m.attachment.path))
      return unsent.length + gone.size
    },
    [canDelete, removeMessages, fail],
  )

  const toggleReaction = useCallback(
    async (chatId, id, emoji) => {
      update((d) =>
        mapMessage(d, chatId, id, (m) => {
          const same = m.reactions.some((r) => r.by === 'me' && r.emoji === emoji)
          const rest = m.reactions.filter((r) => r.by !== 'me')
          return { ...m, reactions: same ? rest : [...rest, { emoji, by: 'me' }] }
        }),
      )
      const { error } = await supabase.rpc('chatly_react', { p_message: id, p_emoji: emoji })
      if (error) {
        fail('Reaksiya qo‘yilmadi', error)
        loadChat(chatId)
      }
    },
    [update, fail, loadChat],
  )

  const toggleMine = useCallback(
    async (chatId, field) => {
      const chat = dataRef.current.chats[chatId]
      if (!chat) return
      const value = !chat.me[field]
      const set = (v) => update((d) => (d.chats[chatId] ? patchIn(d, 'chats', chatId, { me: { ...d.chats[chatId].me, [field]: v } }) : d))
      set(value)
      const { error } = await supabase.from('chatly_members').update({ [field]: value }).eq('chat_id', chatId).eq('user_id', meId)
      if (error) {
        set(!value)
        fail('Saqlanmadi', error)
      }
    },
    [meId, update, fail],
  )
  const togglePin = useCallback((chatId) => toggleMine(chatId, 'pinned'), [toggleMine])
  const toggleMute = useCallback((chatId) => toggleMine(chatId, 'muted'), [toggleMine])

  /** Tarix faqat shu foydalanuvchi uchun tozalanadi */
  const clearChat = useCallback(
    async (chatId, hide = false) => {
      const { error } = await supabase.rpc('chatly_clear_history', { p_chat: chatId, p_hide: hide })
      if (error) {
        fail('Tozalab bo‘lmadi', error)
        return false
      }
      update((d) => ({
        ...patchIn(d, 'chats', chatId, { unread: 0, me: { ...d.chats[chatId]?.me, hidden: hide } }),
        messages: { ...d.messages, [chatId]: [] },
        more: { ...d.more, [chatId]: false },
      }))
      return true
    },
    [update, fail],
  )

  const clearAllHistory = useCallback(async () => {
    const { error } = await supabase.rpc('chatly_clear_history')
    if (error) {
      fail('Tozalab bo‘lmadi', error)
      return false
    }
    update((d) => ({ ...d, messages: Object.fromEntries(Object.keys(d.chats).map((id) => [id, []])), more: {} }))
    await boot()
    return true
  }, [update, boot, fail])

  /** Guruhdan chiqish */
  const leaveGroup = useCallback(
    async (chatId) => {
      leaving.current.add(chatId)
      const { error } = await supabase.from('chatly_members').delete().eq('chat_id', chatId).eq('user_id', meId)
      if (error) {
        leaving.current.delete(chatId)
        fail('Guruhdan chiqib bo‘lmadi', error)
        return false
      }
      update((d) => dropChat(d, chatId))
      return true
    },
    [meId, update, fail],
  )

  /** Shaxsiy chatni ro‘yxatdan olib tashlaydi, guruhdan esa chiqadi */
  const deleteChat = useCallback(
    (chatId) => (dataRef.current.chats[chatId]?.type === 'group' ? leaveGroup(chatId) : clearChat(chatId, true)),
    [leaveGroup, clearChat],
  )

  /** Guruhni hamma uchun o‘chirish (faqat egasi) */
  const deleteGroup = useCallback(
    async (chatId) => {
      leaving.current.add(chatId)
      const { data: rows, error } = await supabase.from('chatly_chats').delete().eq('id', chatId).select('id')
      if (error || !rows.length) {
        leaving.current.delete(chatId)
        fail('Guruh o‘chirilmadi', error ?? { message: 'Buni faqat guruh egasi qila oladi' })
        return false
      }
      update((d) => dropChat(d, chatId))
      return true
    },
    [update, fail],
  )

  const setDraft = useCallback((chatId, text) => {
    setLocal((l) => ((l.drafts[chatId] ?? '') === text ? l : { ...l, drafts: text ? { ...l.drafts, [chatId]: text } : omit(l.drafts, chatId) }))
  }, [])

  const addRecentEmoji = useCallback((emoji) => {
    setLocal((l) => (l.recentEmojis[0] === emoji ? l : { ...l, recentEmojis: [emoji, ...l.recentEmojis.filter((e) => e !== emoji)].slice(0, 24) }))
  }, [])

  // ---------- Odamlar ----------
  const searchUsers = useCallback(
    async (query) => {
      const { data: rows, error } = await supabase.rpc('chatly_search_users', { p_query: query })
      if (error) return { ok: false, error: dbError(error), users: [] }
      addProfiles(rows)
      return { ok: true, users: rows.map(toProfile) }
    },
    [addProfiles],
  )

  const addContact = useCallback(
    async (id) => {
      const { error } = await supabase.from('chatly_contacts').insert({ contact_id: id })
      if (error && error.code !== '23505') {
        fail('Kontakt qo‘shilmadi', error)
        return false
      }
      update((d) => ({ ...d, contacts: { ...d.contacts, [id]: Date.now() } }))
      return true
    },
    [update, fail],
  )

  const deleteContact = useCallback(
    async (id) => {
      const { error } = await supabase.from('chatly_contacts').delete().eq('contact_id', id)
      if (error) {
        fail('Kontakt o‘chirilmadi', error)
        return false
      }
      update((d) => ({ ...d, contacts: omit(d.contacts, id) }))
      return true
    },
    [update, fail],
  )

  /** Shaxsiy chat id’si (bo‘lmasa yaratiladi); xatoda null */
  const openPrivateChat = useCallback(
    async (userId) => {
      const known = Object.values(dataRef.current.chats).find((c) => c.type === 'private' && c.members[userId] && !c.me.hidden)
      if (known) return known.id
      const { data: id, error } = await supabase.rpc('chatly_open_private_chat', { p_user: userId })
      if (error) {
        fail('Chat ochilmadi', error)
        return null
      }
      await loadChat(id)
      return id
    },
    [loadChat, fail],
  )

  const goToChat = useCallback(
    async (userId) => {
      const id = await openPrivateChat(userId)
      if (id) navigateRef.current(`/chats/${id}`)
    },
    [openPrivateChat],
  )

  // ---------- Guruhlar ----------
  const createGroup = useCallback(
    async ({ name, description = '', avatar = '', members }) => {
      const { data: id, error } = await supabase.rpc('chatly_create_group', { p_name: name, p_description: description, p_avatar: avatar, p_members: members })
      if (error) {
        fail('Guruh yaratilmadi', error)
        return null
      }
      await loadChat(id)
      return id
    },
    [loadChat, fail],
  )

  const updateGroup = useCallback(
    async (chatId, { name, description, avatar }) => {
      const patch = { name: name.trim(), description: description.trim(), avatar: avatar || null }
      const { data: rows, error } = await supabase.from('chatly_chats').update(patch).eq('id', chatId).select('id')
      if (error || !rows.length) {
        fail('Guruh yangilanmadi', error ?? { message: 'Buni faqat guruh egasi qila oladi' })
        return false
      }
      update((d) => patchIn(d, 'chats', chatId, { ...patch, avatar: patch.avatar ?? '' }))
      return true
    },
    [update, fail],
  )

  const addMembers = useCallback(
    async (chatId, ids) => {
      const { error } = await supabase.rpc('chatly_add_members', { p_chat: chatId, p_users: ids })
      if (error) {
        fail('A’zo qo‘shilmadi', error)
        return false
      }
      await loadChat(chatId)
      return true
    },
    [loadChat, fail],
  )

  const removeMember = useCallback(
    async (chatId, userId) => {
      const { data: rows, error } = await supabase.from('chatly_members').delete().eq('chat_id', chatId).eq('user_id', userId).select('user_id')
      if (error || !rows.length) {
        fail('A’zo chiqarilmadi', error ?? { message: 'Buni faqat guruh egasi qila oladi' })
        return false
      }
      update((d) => patchIn(d, 'chats', chatId, { members: omit(d.chats[chatId].members, userId) }))
      return true
    },
    [update, fail],
  )

  // ---------- Qo‘ng‘iroqlar tarixi (qo‘ng‘iroqning o‘zi — store/call.jsx) ----------
  const onCallEvent = useCallback((fn) => {
    callListeners.current.add(fn)
    // Ilova ochilayotganda allaqachon jiringlayotgan qo‘ng‘iroq
    Object.values(dataRef.current.calls)
      .filter((c) => c.status === 'ringing')
      .forEach((c) => fn(c))
    return () => callListeners.current.delete(fn)
  }, [])

  const deleteCall = useCallback(
    async (id) => {
      const { error } = await supabase.rpc('chatly_hide_calls', { p_call: id })
      if (error) fail('Yozuv o‘chirilmadi', error)
      else update((d) => ({ ...d, calls: omit(d.calls, id) }))
    },
    [update, fail],
  )
  const clearCalls = useCallback(async () => {
    const { error } = await supabase.rpc('chatly_hide_calls')
    if (error) {
      fail('Tarix tozalanmadi', error)
      return false
    }
    update((d) => ({ ...d, calls: {} }))
    return true
  }, [update, fail])

  // =====================================================================
  //                             SELEKTORLAR
  // =====================================================================

  const contactsById = useMemo(
    () => Object.fromEntries(Object.values(data.profiles).map((p) => [p.id, { ...p, online: online.has(p.id), isContact: p.id in data.contacts, addedAt: data.contacts[p.id] }])),
    [data.profiles, data.contacts, online],
  )
  const contacts = useMemo(() => Object.keys(data.contacts).map((id) => contactsById[id]).filter(Boolean), [data.contacts, contactsById])

  const chats = useMemo(
    () =>
      Object.values(data.chats)
        .filter((c) => !c.me.hidden)
        .map((c) => {
          const others = Object.keys(c.members).filter((id) => id !== meId)
          return {
            id: c.id,
            type: c.type,
            contactId: c.type === 'private' ? c.privateKey.split(':').find((id) => id !== meId) : null,
            name: c.name,
            description: c.description,
            avatar: c.avatar,
            members: others,
            ownerId: Object.keys(c.members).find((id) => c.members[id].role === 'owner') ?? null,
            isOwner: c.me.role === 'owner',
            pinned: c.me.pinned,
            muted: c.me.muted,
            unread: c.unread,
            draft: local.drafts[c.id] ?? '',
            createdAt: c.createdAt,
          }
        }),
    [data.chats, local.drafts, meId],
  )

  // Xabar holati (o‘qildi/yuborildi) va tizim matnlari hisoblab qo‘yiladi. O‘zgarmagan xabar obyekti
  // aynan o‘sha qoladi — aks holda har bir hodisada butun chat qayta chiziladi.
  const shown = useRef(new WeakMap())
  const messages = useMemo(() => {
    const out = {}
    for (const [chatId, list] of Object.entries(data.messages)) {
      const chat = data.chats[chatId]
      if (!chat) continue
      const readUpTo = Math.max(0, ...Object.entries(chat.members).map(([id, m]) => (id === meId ? 0 : m.lastReadAt)))
      out[chatId] = list.map((m) => {
        const text = m.type === 'system' ? systemText(m, meId, data.profiles) : m.text
        const state = m.from !== 'me' ? undefined : m.failed ? 'failed' : m.pending ? 'sending' : m.createdAt <= readUpTo ? 'read' : 'sent'
        const hit = shown.current.get(m)
        if (hit && hit.text === text && hit.status === state) return hit
        const view = { ...m, text, status: state }
        shown.current.set(m, view)
        return view
      })
    }
    return out
  }, [data.messages, data.chats, data.profiles, meId])

  const chatList = useMemo(
    () =>
      chats
        .map((chat) => {
          const list = messages[chat.id] ?? []
          const last = list.at(-1) ?? null
          const contact = chat.type === 'private' ? (contactsById[chat.contactId] ?? null) : null
          return {
            chat,
            last,
            contact,
            title: chat.type === 'group' ? chat.name : (contact?.name ?? 'O‘chirilgan akkaunt'),
            avatar: chat.type === 'group' ? chat.avatar : contact?.avatar,
            online: !!contact?.online,
            time: last?.createdAt ?? chat.createdAt,
            count: list.length,
          }
        })
        .sort((a, b) => Number(b.chat.pinned) - Number(a.chat.pinned) || b.time - a.time),
    [chats, messages, contactsById],
  )

  const calls = useMemo(
    () =>
      Object.values(data.calls)
        .filter(isCallOver)
        .map((c) => toCallRecord(c, meId))
        .sort((a, b) => b.at - a.at),
    [data.calls, meId],
  )

  const totalUnread = useMemo(() => chats.reduce((sum, c) => sum + (c.muted ? 0 : c.unread), 0), [chats])

  useEffect(() => {
    document.title = totalUnread ? `(${totalUnread > 99 ? '99+' : totalUnread}) Chatly` : 'Chatly'
    return () => {
      document.title = 'Chatly'
    }
  }, [totalUnread])

  const value = useMemo(
    () => ({
      me: user,
      contacts,
      contactsById,
      chats,
      chatList,
      messages,
      hasMore: data.more,
      calls,
      recentEmojis: local.recentEmojis,
      totalUnread,
      typing,
      connected,
      activeChatId,
      // amallar
      setActiveChat,
      loadOlder,
      sendMessage,
      retryMessage,
      editMessage,
      canDelete,
      deleteMessages,
      toggleReaction,
      sendTyping,
      markRead,
      markAllRead,
      togglePin,
      toggleMute,
      setDraft,
      clearChat,
      clearAllHistory,
      deleteChat,
      deleteGroup,
      addRecentEmoji,
      searchUsers,
      addContact,
      deleteContact,
      openPrivateChat,
      goToChat,
      createGroup,
      updateGroup,
      addMembers,
      removeMember,
      onCallEvent,
      deleteCall,
      clearCalls,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, contacts, contactsById, chats, chatList, messages, data.more, calls, local.recentEmojis, totalUnread, typing, connected, activeChatId],
  )

  if (status === 'loading') return <Splash />
  if (status !== 'ready') {
    return (
      <ServerProblem
        schema={status === 'schema'}
        message={problem}
        onLogout={logout}
        onRetry={() => {
          setStatus('loading')
          boot()
        }}
      />
    )
  }
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}
