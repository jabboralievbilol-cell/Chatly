import { memo, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ChevronDown,
  CircleAlert,
  Clock,
  EllipsisVertical,
  Eraser,
  LogOut,
  MessageSquarePlus,
  MessagesSquare,
  Pin,
  PinOff,
  SearchX,
  Settings,
  Trash2,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react'
import Avatar from '../ui/Avatar'
import PremiumBadge from '../ui/PremiumBadge'
import { IconButton } from '../ui/Button'
import { Button } from '../ui/Button'
import { SearchInput } from '../ui/Input'
import { Badge, Chips, TypingDots } from '../ui/Controls'
import { Dropdown, Menu } from '../ui/Menu'
import { EmptyState } from '../ui/EmptyState'
import { useConfirm } from '../ui/Confirm'
import { useToast } from '../ui/Toast'
import { PanelHeader } from '../layout/SplitView'
import { useLayout } from '../layout/AppLayout'
import { Highlight } from './RichText'
import { useUserSearch } from '../people/PeopleSearch'
import { useChat } from '../../store/chat'
import { cn, firstName, formatListTime, messagePreview, normalize } from '../../lib/utils'

export default function ChatList({ activeId }) {
  const { chatList, contacts, contactsById, messages, typing, connected, markAllRead, goToChat } = useChat()
  const { openModal } = useLayout()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const q = normalize(query)

  // Bo‘sh shaxsiy chatlar (hali xabar yozilmagan) faqat ochiq bo‘lsa ko‘rinadi
  const visible = useMemo(
    () => chatList.filter((i) => i.count > 0 || i.chat.draft || i.chat.type === 'group' || i.chat.id === activeId),
    [chatList, activeId],
  )

  const counts = {
    all: visible.length,
    private: visible.filter((i) => i.chat.type === 'private').length,
    groups: visible.filter((i) => i.chat.type === 'group').length,
    unread: visible.filter((i) => i.chat.unread > 0).length,
  }

  const filtered = visible
    .filter(
      (i) =>
        filter === 'all' ||
        (filter === 'private' && i.chat.type === 'private') ||
        (filter === 'groups' && i.chat.type === 'group') ||
        (filter === 'unread' && i.chat.unread > 0),
    )
    .filter((i) => !q || normalize(i.title).includes(q) || normalize(i.contact?.username).includes(q))

  // Qidiruvda: chat ochilmagan kontaktlar va xabarlar
  const contactResults = q
    ? contacts.filter(
        (c) => (normalize(c.name).includes(q) || normalize(c.username).includes(q)) && !filtered.some((i) => i.contact?.id === c.id),
      )
    : []

  // Kontaktlarda bo‘lmagan Chatly foydalanuvchilari
  const global = useUserSearch(query)
  const globalResults = global.users.filter((u) => !contactResults.some((c) => c.id === u.id) && !filtered.some((i) => i.contact?.id === u.id))

  const messageResults = useMemo(() => {
    if (q.length < 2) return []
    const out = []
    for (const item of chatList) {
      const list = messages[item.chat.id] ?? []
      for (let k = list.length - 1; k >= 0 && out.length < 30; k--) {
        const m = list[k]
        if (!m.type && m.text && normalize(m.text).includes(q)) out.push({ item, m })
      }
    }
    return out.sort((a, b) => b.m.createdAt - a.m.createdAt)
  }, [q, chatList, messages])

  const online = useMemo(() => contacts.filter((c) => c.online), [contacts])

  const nothingFound = q && !global.loading && !filtered.length && !contactResults.length && !globalResults.length && !messageResults.length

  return (
    <>
      <PanelHeader
        title={connected ? 'Chatlar' : 'Ulanmoqda…'}
        actions={
          <>
            <IconButton icon={MessageSquarePlus} label="Yangi chat" onClick={() => openModal('newChat')} />
            <Dropdown
              trigger={({ ref, toggle, open }) => <IconButton ref={ref} icon={EllipsisVertical} label="Ko‘proq" onClick={toggle} active={open} />}
              items={[
                { label: 'Yangi guruh', icon: UsersRound, onClick: () => openModal('createGroup') },
                { label: 'Yangi kontakt', icon: UserPlus, onClick: () => openModal('contact') },
                { label: 'Hammasini o‘qilgan qilish', icon: CheckCheck, onClick: markAllRead, disabled: !counts.unread },
                { divider: true },
                { label: 'Sozlamalar', icon: Settings, onClick: () => navigate('/settings') },
              ]}
            />
          </>
        }
      />

      <div className="px-4 pb-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Chat, odam yoki xabar qidirish..." />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
        {!q && online.length > 0 && (
          <div className="pb-2">
            <div className="flex items-center justify-between px-4 pb-2">
              <h2 className="text-[15px] font-bold">Hozir online</h2>
              <span className="text-xs font-semibold text-link">{online.length} kishi</span>
            </div>
            <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
              {online.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => goToChat(c.id)}
                  className="group flex w-[58px] shrink-0 animate-fade-in flex-col items-center gap-1.5"
                  title={c.name}
                >
                  <span className="rounded-full p-[2px] ring-2 ring-accent/60 transition-transform group-hover:scale-105">
                    <Avatar src={c.avatar} name={c.name} size={50} online />
                  </span>
                  <span className="w-full truncate text-center text-xs font-medium text-muted group-hover:text-fg">{firstName(c.name)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="px-4 pt-1 pb-2">
          <Chips
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Hammasi' },
              { value: 'private', label: 'Shaxsiy' },
              { value: 'groups', label: 'Guruhlar' },
              { value: 'unread', label: 'O‘qilmagan', count: counts.unread },
            ]}
          />
        </div>

        {visible.length === 0 && !q ? (
          <EmptyState
            icon={MessagesSquare}
            title="Hali chatlar yo‘q"
            description="Do‘stlaringiz bilan suhbatni boshlang yoki yangi guruh yarating"
            action={
              <Button icon={MessageSquarePlus} onClick={() => openModal('newChat')}>
                Yangi chat
              </Button>
            }
          />
        ) : nothingFound ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-sm text-muted">
            <SearchX className="size-10 text-subtle" />
            <p className="font-semibold text-fg">Hech narsa topilmadi</p>
            <p>“{query}” bo‘yicha natija yo‘q</p>
          </div>
        ) : (
          <>
            {q && filtered.length > 0 && <SectionTitle>Chatlar</SectionTitle>}
            {!q && filtered.length === 0 && <p className="px-6 py-10 text-center text-sm text-muted">Bu bo‘limda chatlar yo‘q</p>}
            <div className="space-y-0.5 px-2">
              {filtered.map((item) => (
                <ChatListItem
                  key={item.chat.id}
                  item={item}
                  active={item.chat.id === activeId}
                  typingName={typing[item.chat.id] ? firstName(contactsById[typing[item.chat.id]]?.name ?? '') : null}
                  senderName={item.chat.type === 'group' && item.last ? firstName(contactsById[item.last.from]?.name ?? '') : null}
                  query={query}
                />
              ))}
            </div>

            {[
              ['Kontaktlar', contactResults],
              ['Boshqa foydalanuvchilar', globalResults],
            ].map(([title, people]) =>
              people.length > 0 ? (
              <div key={title}>
                <SectionTitle>{title}</SectionTitle>
                <div className="space-y-0.5 px-2">
                  {people.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => goToChat(c.id)}
                      className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-hover"
                    >
                      <Avatar src={c.avatar} name={c.name} size={46} online={c.online} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">
                          <Highlight text={c.name} query={query} />
                        </p>
                        <p className="truncate text-[13px] text-muted">
                          @<Highlight text={c.username} query={query} />
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              ) : null,
            )}

            {messageResults.length > 0 && (
              <>
                <SectionTitle>Xabarlar · {messageResults.length}</SectionTitle>
                <div className="space-y-0.5 px-2">
                  {messageResults.map(({ item, m }) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => navigate(`/chats/${item.chat.id}`, { state: { focus: m.id } })}
                      className="flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-hover"
                    >
                      <Avatar src={item.avatar} name={item.title} size={46} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <p className="truncate font-semibold">{item.title}</p>
                          <span className="ml-auto shrink-0 text-[11.5px] text-muted">{formatListTime(m.createdAt)}</span>
                        </div>
                        <p className="truncate text-[13px] text-muted">
                          {m.from === 'me' && <span className="font-medium text-fg/80">Siz: </span>}
                          <Highlight text={m.text} query={query} />
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </>
  )
}

function SectionTitle({ children }) {
  return <p className="px-5 pt-3 pb-1.5 text-xs font-bold tracking-wider text-subtle uppercase">{children}</p>
}

const ChatListItem = memo(function ChatListItem({ item, active, typingName, senderName, query }) {
  const { chat, contact, last, title, avatar, online } = item
  const { togglePin, toggleMute, markRead, clearChat, deleteChat } = useChat()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const btnRef = useRef(null)
  const [menu, setMenu] = useState(null) // { point } | { anchor: true }

  const isGroup = chat.type === 'group'
  const mineLast = last && last.from === 'me' && !last.type

  const onClear = async () => {
    if (await confirm({ title: 'Tarixni tozalash', message: `«${title}» chatidagi xabarlar faqat sizda o‘chadi, boshqalarda qoladi.`, confirmText: 'Tozalash', danger: true })) {
      if (await clearChat(chat.id)) toast.success('Chat tarixi tozalandi')
    }
  }
  const onDelete = async () => {
    const ok = await confirm({
      title: isGroup ? 'Guruhni tark etish' : 'Chatni o‘chirish',
      message: isGroup ? `«${title}» guruhidan chiqasiz va chat ro‘yxatingizdan o‘chadi.` : `«${title}» bilan chat va uning tarixi faqat sizda o‘chadi.`,
      confirmText: isGroup ? 'Tark etish' : 'O‘chirish',
      danger: true,
    })
    if (!ok) return
    if (active) navigate('/chats')
    if (await deleteChat(chat.id)) toast.success(isGroup ? 'Guruhdan chiqdingiz' : 'Chat o‘chirildi')
  }

  const items = [
    { label: chat.pinned ? 'Qadashni bekor qilish' : 'Qadash', icon: chat.pinned ? PinOff : Pin, onClick: () => togglePin(chat.id) },
    { label: chat.muted ? 'Ovozni yoqish' : 'Ovozsiz qilish', icon: chat.muted ? Bell : BellOff, onClick: () => toggleMute(chat.id) },
    { label: 'O‘qilgan deb belgilash', icon: CheckCheck, onClick: () => markRead(chat.id), hidden: !chat.unread },
    { divider: true },
    { label: 'Tarixni tozalash', icon: Eraser, onClick: onClear },
    { label: isGroup ? 'Guruhni tark etish' : 'Chatni o‘chirish', icon: isGroup ? LogOut : Trash2, onClick: onDelete, danger: true },
  ]

  let preview
  if (typingName) {
    preview = (
      <span className="flex items-center gap-1.5 font-medium text-link">
        <TypingDots />
        {isGroup ? `${typingName} yozmoqda` : 'yozmoqda'}…
      </span>
    )
  } else if (chat.draft && !active) {
    preview = (
      <>
        <span className="font-medium text-danger">Qoralama: </span>
        {chat.draft}
      </>
    )
  } else if (!last) {
    preview = <span className="italic">{isGroup ? 'Guruh yaratildi' : 'Suhbatni boshlang'}</span>
  } else {
    const prefix = mineLast ? 'Siz: ' : isGroup && senderName && !last.type ? `${senderName}: ` : ''
    preview = (
      <>
        {prefix && <span className="font-medium text-fg/80">{prefix}</span>}
        {messagePreview(last)}
      </>
    )
  }

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/chats/${chat.id}`)}
        onKeyDown={(e) => e.key === 'Enter' && navigate(`/chats/${chat.id}`)}
        onContextMenu={(e) => {
          e.preventDefault()
          setMenu({ point: { x: e.clientX, y: e.clientY } })
        }}
        className={cn(
          'group relative flex w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors duration-150 outline-none select-none',
          'focus-visible:ring-2 focus-visible:ring-accent/50',
          active ? 'bg-accent/15' : 'hover:bg-hover',
        )}
      >
        {active && <span className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full bg-accent" />}
        <Avatar src={avatar} name={title} size={52} online={online} dotClassName={active ? 'ring-panel' : 'ring-panel'} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {isGroup && <Users className="size-3.5 shrink-0 text-muted" />}
            <span className="truncate text-[15px] font-semibold">
              <Highlight text={title} query={query} />
            </span>
            {contact && <PremiumBadge size={14} />}
            {chat.muted && <BellOff className="size-3.5 shrink-0 text-subtle" />}
            <span className={cn('ml-auto flex shrink-0 items-center gap-1 pl-1 text-[11.5px]', chat.unread && !chat.muted ? 'font-semibold text-link' : 'text-muted')}>
              {mineLast &&
                (last.status === 'read' ? (
                  <CheckCheck className="size-4 text-link" />
                ) : last.status === 'failed' ? (
                  <CircleAlert className="size-4 text-danger" />
                ) : last.status === 'sending' ? (
                  <Clock className="size-3.5 text-muted" />
                ) : (
                  <Check className="size-4 text-muted" />
                ))}
              {formatListTime(item.time)}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-[13.5px] text-muted">{preview}</p>
            {chat.pinned && !chat.unread && <Pin className="size-3.5 shrink-0 rotate-45 text-subtle" />}
            <Badge count={chat.unread} muted={chat.muted} />
            <button
              ref={btnRef}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setMenu((m) => (m ? null : { anchor: true }))
              }}
              className={cn(
                '-mr-1 grid size-6 shrink-0 place-items-center rounded-full text-muted transition-all hover:bg-line hover:text-fg',
                menu ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 [@media(hover:none)]:hidden',
              )}
              aria-label="Chat amallari"
              title="Chat amallari"
            >
              <ChevronDown className="size-4" />
            </button>
          </div>
        </div>
      </div>
      <Menu open={!!menu} onClose={() => setMenu(null)} point={menu?.point} anchorRef={menu?.anchor ? btnRef : undefined} items={items} />
    </>
  )
})
