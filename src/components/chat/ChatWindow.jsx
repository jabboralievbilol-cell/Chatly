import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  Bell,
  BellOff,
  ChevronDown,
  ChevronUp,
  Copy,
  EllipsisVertical,
  Eraser,
  Info,
  LoaderCircle,
  LogOut,
  MessageCircle,
  PanelRight,
  Phone,
  Pin,
  PinOff,
  Search,
  Settings2,
  SquareCheck,
  Trash2,
  Upload,
  UserRound,
  Video,
  X,
} from 'lucide-react'
import Avatar from '../ui/Avatar'
import PremiumBadge from '../ui/PremiumBadge'
import { IconButton } from '../ui/Button'
import { Dropdown } from '../ui/Menu'
import { TypingDots } from '../ui/Controls'
import { useConfirm } from '../ui/Confirm'
import { useToast } from '../ui/Toast'
import MessageBubble from './MessageBubble'
import Composer from './Composer'
import InfoPanel from './InfoPanel'
import Lightbox from './Lightbox'
import { useChat } from '../../store/chat'
import { useCall } from '../../store/call'
import { useSettings } from '../../store/settings'
import { load, save } from '../../store/storage'
import { wallpaperClass } from '../../lib/theme'
import { useMediaQuery } from '../../lib/hooks'
import { MINUTE, cn, copyText, firstName, formatDayLabel, formatLastSeen, nameColor, normalize } from '../../lib/utils'

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()
const groupable = (a, b) => a && b && a.from === b.from && !a.type && !b.type && sameDay(a.createdAt, b.createdAt) && Math.abs(b.createdAt - a.createdAt) < 5 * MINUTE

export default function ChatWindow({ chat }) {
  const {
    messages,
    contactsById,
    typing,
    setActiveChat,
    markRead,
    sendMessage,
    editMessage,
    canDelete,
    deleteMessages,
    retryMessage,
    toggleReaction,
    hasMore,
    loadOlder,
    toggleMute,
    togglePin,
    clearChat,
    deleteChat,
  } = useChat()
  const { startCall } = useCall()
  const { settings } = useSettings()
  const confirm = useConfirm()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const isXl = useMediaQuery('(min-width: 1280px)')

  const list = useMemo(() => messages[chat.id] ?? [], [messages, chat.id])
  const byId = useMemo(() => Object.fromEntries(list.map((m) => [m.id, m])), [list])
  const isGroup = chat.type === 'group'
  const contact = isGroup ? null : contactsById[chat.contactId]
  const title = isGroup ? chat.name : (contact?.name ?? 'O‘chirilgan akkaunt')
  const avatar = isGroup ? chat.avatar : contact?.avatar
  const members = isGroup ? chat.members.map((id) => contactsById[id]).filter(Boolean) : []
  const typingId = typing[chat.id]
  const typingContact = typingId ? contactsById[typingId] : null
  const disabled = !isGroup && !contact
  const more = !!hasMore[chat.id]

  const [replyTo, setReplyTo] = useState(null)
  const [editing, setEditing] = useState(null)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [matchIndex, setMatchIndex] = useState(0)
  const [infoOpen, setInfoOpen] = useState(() => window.innerWidth >= 1280 && load('ui:info', true))
  const [lightbox, setLightbox] = useState(null)
  const [flashId, setFlashId] = useState(null)
  const [showDown, setShowDown] = useState(false)
  const [dragging, setDragging] = useState(false)

  const scrollRef = useRef(null)
  const composerRef = useRef(null)
  const atBottom = useRef(true)

  // ---------- Faol chat va o‘qilgan holat ----------
  useEffect(() => {
    setActiveChat(chat.id)
    markRead(chat.id)
    return () => setActiveChat(null)
  }, [chat.id, setActiveChat, markRead])

  useEffect(() => {
    if (chat.unread && !document.hidden) markRead(chat.id)
  }, [chat.unread, chat.id, markRead])

  useEffect(() => {
    const onVis = () => !document.hidden && markRead(chat.id)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [chat.id, markRead])

  // ---------- Skroll ----------
  const scrollToBottom = useCallback((smooth) => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  useLayoutEffect(() => {
    scrollToBottom(false)
  }, [chat.id, scrollToBottom])

  // Eski xabarlar tepaga qo‘shilganda ko‘rinib turgan joy siljimasin
  const firstId = list[0]?.id
  const anchor = useRef({ id: null, height: 0, top: 0 })
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const prev = anchor.current
    if (prev.id && prev.id !== firstId && list.some((m) => m.id === prev.id)) el.scrollTop = prev.top + (el.scrollHeight - prev.height)
    anchor.current = { id: firstId, height: el.scrollHeight, top: el.scrollTop }
  }, [firstId, list])

  // Xabarlar kam bo‘lib skroll chiqmasa ham eskilari yuklansin
  useEffect(() => {
    const el = scrollRef.current
    if (more && el && el.scrollHeight <= el.clientHeight + 200) loadOlder(chat.id)
  }, [more, list.length, chat.id, loadOlder])

  const lastMsg = list[list.length - 1]
  useEffect(() => {
    if (!lastMsg) return
    if (lastMsg.from === 'me' || atBottom.current) scrollToBottom(true)
  }, [lastMsg?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (typingId && atBottom.current) scrollToBottom(true)
  }, [typingId, scrollToBottom])

  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight
    atBottom.current = dist < 120
    anchor.current = { ...anchor.current, height: el.scrollHeight, top: el.scrollTop }
    if (more && el.scrollTop < 300) loadOlder(chat.id)
    setShowDown(dist > 400)
  }

  const scrollToMessage = useCallback((id, flash = true) => {
    const el = scrollRef.current?.querySelector(`[data-mid="${id}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (flash) {
      setFlashId(id)
      setTimeout(() => setFlashId((f) => (f === id ? null : f)), 1700)
    }
  }, [])

  // Qidiruv natijasidan kelganda — xabarga o‘tish
  useEffect(() => {
    const focus = location.state?.focus
    if (!focus) return
    requestAnimationFrame(() => scrollToMessage(focus))
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Chat ichida qidirish ----------
  const matches = useMemo(() => {
    const q = normalize(searchQuery)
    if (!q) return []
    return list.filter((m) => !m.type && m.text && normalize(m.text).includes(q)).map((m) => m.id)
  }, [list, searchQuery])

  useEffect(() => {
    setMatchIndex(Math.max(0, matches.length - 1))
  }, [searchQuery]) // eslint-disable-line react-hooks/exhaustive-deps

  const currentMatch = matches[Math.min(matchIndex, matches.length - 1)]
  useEffect(() => {
    if (currentMatch) scrollToMessage(currentMatch, false)
  }, [currentMatch, scrollToMessage])

  // Qidiruv butun tarixni ko‘rsin
  useEffect(() => {
    if (searchOpen && searchQuery.trim() && more) loadOlder(chat.id, 200)
  }, [searchOpen, searchQuery, more, list.length, chat.id, loadOlder])

  const openSearch = () => {
    setSearchOpen(true)
    if (!isXl) setInfoOpen(false)
  }
  const closeSearch = () => {
    setSearchOpen(false)
    setSearchQuery('')
  }

  // ---------- Info panel ----------
  const toggleInfo = () => {
    setInfoOpen((o) => {
      if (isXl) save('ui:info', !o)
      return !o
    })
  }

  // ---------- Xabar amallari ----------
  const onSend = ({ text, attachment }) => {
    if (editing) {
      editMessage(chat.id, editing.id, text)
      setEditing(null)
      return
    }
    sendMessage(chat.id, { text, attachment, replyTo: replyTo?.id ?? null })
    setReplyTo(null)
    atBottom.current = true
  }

  const onReply = useCallback((m) => {
    setEditing(null)
    setReplyTo(m)
  }, [])
  const onEdit = useCallback((m) => {
    setReplyTo(null)
    setEditing(m)
  }, [])
  const onReact = useCallback((id, emoji) => toggleReaction(chat.id, id, emoji), [chat.id, toggleReaction])
  const onCopy = useCallback(
    async (m) => {
      if (await copyText(m.text)) toast.success('Nusxa olindi')
    },
    [toast],
  )
  const onDelete = useCallback(
    async (m) => {
      const ok = await confirm({ title: 'Xabarni o‘chirish', message: 'Xabar chatdagi hamma uchun o‘chadi. Bu amalni qaytarib bo‘lmaydi.', confirmText: 'O‘chirish', danger: true })
      if (!ok || !(await deleteMessages(chat.id, [m.id]))) return
      setReplyTo((r) => (r?.id === m.id ? null : r))
      setEditing((e) => (e?.id === m.id ? null : e))
      toast.success('Xabar o‘chirildi')
    },
    [chat.id, confirm, deleteMessages, toast],
  )
  const onStartSelect = useCallback((id) => {
    setSelecting(true)
    setSelected([id])
  }, [])
  const onToggleSelect = useCallback((id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])), [])
  const cancelSelect = () => {
    setSelecting(false)
    setSelected([])
  }

  const deleteSelected = async () => {
    if (!selected.length) return
    const ok = await confirm({
      title: `${selected.length} ta xabarni o‘chirish`,
      message: 'Tanlangan xabarlar chatdagi hamma uchun o‘chadi. Bu amalni qaytarib bo‘lmaydi.',
      confirmText: 'O‘chirish',
      danger: true,
    })
    if (!ok) return
    const count = await deleteMessages(chat.id, selected)
    if (count) toast.success('Xabarlar o‘chirildi', `${count} ta xabar`)
    cancelSelect()
  }

  const canDeleteSelected = selected.length > 0 && selected.every((id) => byId[id] && canDelete(byId[id]))

  const copySelected = async () => {
    const text = list
      .filter((m) => selected.includes(m.id) && m.text)
      .map((m) => m.text)
      .join('\n')
    if (text && (await copyText(text))) toast.success('Nusxa olindi', `${selected.length} ta xabar`)
    cancelSelect()
  }

  const images = useMemo(() => list.filter((m) => m.attachment?.kind === 'image'), [list])
  const onOpenImage = useCallback((id) => setLightbox(images.findIndex((m) => m.id === id)), [images])
  const onCall = useCallback((video) => startCall(chat.id, video), [chat.id, startCall])
  const onRetry = useCallback((id) => retryMessage(chat.id, id), [chat.id, retryMessage])
  const senderName = (m) => (m.from === 'me' ? 'Siz' : (contactsById[m.from]?.name ?? 'O‘chirilgan akkaunt'))

  const onClear = async () => {
    if (await confirm({ title: 'Tarixni tozalash', message: `«${title}» chatidagi xabarlar faqat sizda o‘chadi, boshqalarda qoladi.`, confirmText: 'Tozalash', danger: true })) {
      if (await clearChat(chat.id)) toast.success('Chat tarixi tozalandi')
    }
  }
  const onDeleteChat = async () => {
    const ok = await confirm({
      title: isGroup ? 'Guruhni tark etish' : 'Chatni o‘chirish',
      message: isGroup ? `«${title}» guruhidan chiqasiz.` : `«${title}» bilan chat va uning tarixi faqat sizda o‘chadi.`,
      confirmText: isGroup ? 'Tark etish' : 'O‘chirish',
      danger: true,
    })
    if (!ok) return
    navigate('/chats')
    if (await deleteChat(chat.id)) toast.success(isGroup ? 'Guruhdan chiqdingiz' : 'Chat o‘chirildi')
  }

  // ---------- Holat matni ----------
  let status
  if (typingContact) {
    status = (
      <span className="flex items-center gap-1.5 font-medium text-link">
        <TypingDots />
        {isGroup ? `${firstName(typingContact.name)} yozmoqda` : 'yozmoqda'}…
      </span>
    )
  } else if (isGroup) {
    status = `${members.length + 1} a’zo, ${members.filter((m) => m.online).length} online`
  } else if (contact?.online) {
    status = <span className="font-medium text-link">online</span>
  } else if (contact) {
    status = `oxirgi marta ${formatLastSeen(contact.lastSeen)}`
  } else {
    status = 'bu hisob o‘chirilgan'
  }

  // ---------- Xabarlar ro‘yxatini qurish ----------
  const rows = []
  list.forEach((m, i) => {
    const prev = list[i - 1]
    if (!prev || !sameDay(prev.createdAt, m.createdAt)) rows.push({ kind: 'day', key: `day-${m.id}`, ts: m.createdAt })
    if (m.type === 'system') {
      rows.push({ kind: 'system', key: m.id, m })
      return
    }
    rows.push({ kind: 'msg', key: m.id, m, isFirst: !groupable(prev, m), isLast: !groupable(m, list[i + 1]) })
  })

  const menuItems = [
    { label: 'Chatda qidirish', icon: Search, onClick: openSearch },
    { label: isGroup ? 'Guruh ma’lumotlari' : 'Suhbatdosh haqida', icon: Info, onClick: () => setInfoOpen(true) },
    { label: chat.muted ? 'Ovozni yoqish' : 'Ovozsiz qilish', icon: chat.muted ? Bell : BellOff, onClick: () => toggleMute(chat.id) },
    { label: chat.pinned ? 'Qadashni bekor qilish' : 'Chatni qadash', icon: chat.pinned ? PinOff : Pin, onClick: () => togglePin(chat.id) },
    { label: 'Xabarlarni tanlash', icon: SquareCheck, onClick: () => setSelecting(true), disabled: !list.length },
    isGroup
      ? { label: 'Guruh sozlamalari', icon: Settings2, onClick: () => navigate(`/groups/${chat.id}`) }
      : { label: 'Profilni ochish', icon: UserRound, onClick: () => navigate(`/contacts/${chat.contactId}`), hidden: !contact },
    { divider: true },
    { label: 'Tarixni tozalash', icon: Eraser, onClick: onClear, disabled: !list.length },
    { label: isGroup ? 'Guruhni tark etish' : 'Chatni o‘chirish', icon: isGroup ? LogOut : Trash2, onClick: onDeleteChat, danger: true },
  ]

  return (
    <div className="flex min-h-0 flex-1">
      <div
        className="relative flex min-w-0 flex-1 flex-col"
        onDragOver={(e) => {
          if (disabled || !e.dataTransfer.types.includes('Files')) return
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false)
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files?.length) return
          e.preventDefault()
          setDragging(false)
          composerRef.current?.addFiles(e.dataTransfer.files)
        }}
      >
        {/* ---------- Sarlavha ---------- */}
        {selecting ? (
          <header className="z-10 flex h-[68px] shrink-0 animate-fade-in items-center gap-2 border-b border-line bg-panel px-2 sm:px-4">
            <IconButton icon={X} label="Bekor qilish" onClick={cancelSelect} />
            <p className="flex-1 font-bold">{selected.length} ta tanlandi</p>
            <IconButton icon={Copy} label="Nusxa olish" onClick={copySelected} disabled={!selected.length} />
            <IconButton icon={Trash2} label="O‘chirish" variant="danger" onClick={deleteSelected} disabled={!canDeleteSelected} />
          </header>
        ) : (
          <header className="z-10 flex h-[68px] shrink-0 items-center gap-1 border-b border-line bg-panel/85 px-2 backdrop-blur-xl sm:gap-2 sm:px-4">
            <IconButton icon={ArrowLeft} label="Orqaga" onClick={() => navigate('/chats')} className="md:hidden" />
            <button type="button" onClick={toggleInfo} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1 pr-2 pl-1 text-left transition-colors hover:bg-hover/60">
              <Avatar src={avatar} name={title} size={44} online={!!contact?.online} />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[15.5px] font-bold">
                  <span className="truncate">{title}</span>
                  {contact && <PremiumBadge size={15} />}
                </p>
                <div className="truncate text-[13px] text-muted">{status}</div>
              </div>
            </button>
            <div className="flex shrink-0 items-center">
              <IconButton icon={Search} label="Qidirish" onClick={() => (searchOpen ? closeSearch() : openSearch())} active={searchOpen} className="max-sm:hidden" />
              {!isGroup && (
                <>
                  <IconButton icon={Phone} label="Audio qo‘ng‘iroq" onClick={() => startCall(chat.id, false)} disabled={disabled} />
                  <IconButton icon={Video} label="Video qo‘ng‘iroq" onClick={() => startCall(chat.id, true)} disabled={disabled} />
                </>
              )}
              <IconButton icon={PanelRight} label="Ma’lumot paneli" onClick={toggleInfo} active={infoOpen} className="max-lg:hidden" />
              <Dropdown trigger={({ ref, toggle, open }) => <IconButton ref={ref} icon={EllipsisVertical} label="Chat menyusi" onClick={toggle} active={open} />} items={menuItems} />
            </div>
          </header>
        )}

        {/* ---------- Chat ichida qidirish ---------- */}
        {searchOpen && !selecting && (
          <div className="z-10 flex shrink-0 animate-fade-in items-center gap-2 border-b border-line bg-panel px-3 py-2 sm:px-4">
            <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl bg-surface px-3 focus-within:ring-2 focus-within:ring-accent/40">
              <Search className="size-4 shrink-0 text-subtle" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') closeSearch()
                  if (e.key === 'Enter') setMatchIndex((i) => (e.shiftKey ? Math.min(matches.length - 1, i + 1) : Math.max(0, i - 1)))
                }}
                placeholder="Xabarlardan qidirish..."
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
              <span className="shrink-0 text-xs font-medium text-muted tabular-nums">
                {searchQuery ? (matches.length ? `${Math.min(matchIndex, matches.length - 1) + 1}/${matches.length}` : '0 ta') : ''}
              </span>
            </div>
            <IconButton icon={ChevronUp} size="sm" label="Oldingi (eskiroq)" onClick={() => setMatchIndex((i) => Math.max(0, i - 1))} disabled={!matches.length || matchIndex <= 0} />
            <IconButton
              icon={ChevronDown}
              size="sm"
              label="Keyingi (yangiroq)"
              onClick={() => setMatchIndex((i) => Math.min(matches.length - 1, i + 1))}
              disabled={!matches.length || matchIndex >= matches.length - 1}
            />
            <IconButton icon={X} size="sm" label="Yopish" onClick={closeSearch} />
          </div>
        )}

        {/* ---------- Xabarlar ---------- */}
        <div ref={scrollRef} onScroll={onScroll} className={cn('relative min-h-0 flex-1 overflow-y-auto bg-chat', wallpaperClass(settings.wallpaper))}>
          {list.length === 0 && !typingContact ? (
            <div className="flex h-full items-center justify-center p-6">
              <div className="w-full max-w-xs animate-scale-in rounded-3xl border border-line bg-panel/85 p-6 text-center shadow-xl backdrop-blur-md">
                <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-accent/12 text-link">
                  <MessageCircle className="size-7" />
                </span>
                <h3 className="font-bold">Hali xabarlar yo‘q</h3>
                <p className="mt-1 text-sm text-muted">{isGroup ? 'Guruhda birinchi bo‘lib yozing' : `${firstName(title)} bilan suhbatni boshlang`}</p>
                {!disabled && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {['Salom!', 'Qalaysiz?', 'Ishlar qanday?'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => sendMessage(chat.id, { text: t })}
                        className="rounded-full bg-accent/12 px-3.5 py-1.5 text-sm font-semibold text-link transition-colors hover:bg-accent/20"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl pt-2 pb-4 sm:px-2">
              {more && (
                <div className="flex justify-center py-3 text-muted" role="status" aria-label="Eski xabarlar yuklanmoqda">
                  <LoaderCircle className="size-5 animate-spin" />
                </div>
              )}
              {rows.map((r) => {
                if (r.kind === 'day') {
                  return (
                    <div key={r.key} className="sticky top-2 z-[5] my-3 flex justify-center">
                      <span className="rounded-full border border-line bg-panel/85 px-3 py-1 text-xs font-semibold text-muted shadow-sm backdrop-blur-md">
                        {formatDayLabel(r.ts)}
                      </span>
                    </div>
                  )
                }
                if (r.kind === 'system') {
                  return (
                    <div key={r.key} data-mid={r.m.id} className="my-2 flex justify-center px-4">
                      <span className="rounded-full bg-black/25 px-3 py-1 text-center text-xs font-medium text-white backdrop-blur-sm dark:bg-white/10">
                        {r.m.text}
                      </span>
                    </div>
                  )
                }
                const m = r.m
                const replyMsg = m.replyTo ? (byId[m.replyTo] ?? m.reply ?? { deleted: true }) : null
                return (
                  <MessageBubble
                    key={r.key}
                    m={m}
                    mine={m.from === 'me'}
                    isGroup={isGroup}
                    sender={contactsById[m.from]}
                    isFirst={r.isFirst}
                    isLast={r.isLast}
                    replyMsg={replyMsg}
                    replyName={replyMsg ? (replyMsg.deleted ? 'Xabar' : senderName(replyMsg)) : null}
                    query={searchOpen ? searchQuery : ''}
                    isMatch={searchOpen && currentMatch === m.id}
                    flash={flashId === m.id}
                    selecting={selecting}
                    selected={selected.includes(m.id)}
                    onReply={onReply}
                    onReact={onReact}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onCopy={onCopy}
                    onStartSelect={onStartSelect}
                    onToggleSelect={onToggleSelect}
                    onOpenImage={onOpenImage}
                    onJump={scrollToMessage}
                    onCall={onCall}
                    onRetry={onRetry}
                    deletable={canDelete(m)}
                  />
                )
              })}

              {typingContact && (
                <div className="mt-2.5 flex animate-msg-in items-end gap-2 px-2 sm:px-3">
                  {isGroup && <Avatar src={typingContact.avatar} name={typingContact.name} size={34} />}
                  <div className="rounded-[20px] rounded-bl-md bg-bubble-in px-4 py-3 text-muted shadow-sm ring-1 ring-line/70">
                    {isGroup && (
                      <p className="mb-1 text-[13px] font-bold" style={{ color: nameColor(typingContact.id) }}>
                        {typingContact.name}
                      </p>
                    )}
                    <TypingDots />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {showDown && (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            className="absolute right-4 bottom-24 z-10 grid size-11 animate-scale-in place-items-center rounded-full border border-line bg-elevated text-muted shadow-xl transition-colors hover:text-fg sm:right-6"
            aria-label="Pastga tushish"
            title="Pastga tushish"
          >
            <ArrowDown className="size-5" />
            {chat.unread > 0 && (
              <span className="absolute -top-1.5 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-on-accent">{chat.unread}</span>
            )}
          </button>
        )}

        {dragging && (
          <div className="pointer-events-none absolute inset-3 z-20 flex animate-fade-in flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-accent bg-panel/85 backdrop-blur-sm">
            <span className="grid size-16 place-items-center rounded-2xl bg-accent/15 text-link">
              <Upload className="size-8" />
            </span>
            <p className="font-bold">Faylni shu yerga tashlang</p>
            <p className="text-sm text-muted">Rasm yoki 20 MB gacha bo‘lgan fayl</p>
          </div>
        )}

        {!selecting && (
          <Composer
            ref={composerRef}
            chat={chat}
            disabled={disabled}
            replyTo={replyTo}
            replyName={replyTo ? senderName(replyTo) : ''}
            onCancelReply={() => setReplyTo(null)}
            editing={editing}
            onCancelEdit={() => setEditing(null)}
            onSend={onSend}
          />
        )}
      </div>

      {infoOpen && (
        <InfoPanel
          chat={chat}
          overlay={!isXl}
          onClose={() => {
            setInfoOpen(false)
            if (isXl) save('ui:info', false)
          }}
          onOpenImage={onOpenImage}
          onSearch={() => {
            if (!isXl) setInfoOpen(false)
            openSearch()
          }}
        />
      )}

      {lightbox !== null && lightbox >= 0 && images.length > 0 && (
        <Lightbox images={images} index={Math.min(lightbox, images.length - 1)} onIndex={setLightbox} onClose={() => setLightbox(null)} senderName={senderName} />
      )}
    </div>
  )
}
