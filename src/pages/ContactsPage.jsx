import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  AtSign,
  CalendarDays,
  ChevronRight,
  Contact,
  Image,
  Info,
  MessageCircle,
  MessagesSquare,
  Phone,
  SearchX,
  Trash2,
  UserPlus,
  Users,
  Video,
} from 'lucide-react'
import { DetailBackdrop, PanelHeader, SplitView } from '../components/layout/SplitView'
import { useLayout } from '../components/layout/AppLayout'
import Avatar from '../components/ui/Avatar'
import PremiumBadge from '../components/ui/PremiumBadge'
import { Button, IconButton } from '../components/ui/Button'
import { SearchInput } from '../components/ui/Input'
import { Chips } from '../components/ui/Controls'
import { EmptyState } from '../components/ui/EmptyState'
import { useConfirm } from '../components/ui/Confirm'
import { useToast } from '../components/ui/Toast'
import { Highlight } from '../components/chat/RichText'
import { useChat } from '../store/chat'
import { useCall } from '../store/call'
import { cn, copyText, formatDate, formatLastSeen, normalize } from '../lib/utils'

function ContactList({ activeId }) {
  const { contacts, goToChat } = useChat()
  const { openModal } = useLayout()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const q = normalize(query)
  const onlineCount = contacts.filter((c) => c.online).length

  const groups = useMemo(() => {
    const list = [...contacts]
      .filter((c) => filter === 'all' || c.online)
      .filter((c) => !q || normalize(c.name).includes(q) || normalize(c.username).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
    const map = new Map()
    for (const c of list) {
      const letter = c.name[0]?.toUpperCase() ?? '#'
      if (!map.has(letter)) map.set(letter, [])
      map.get(letter).push(c)
    }
    return [...map.entries()]
  }, [contacts, filter, q])

  return (
    <>
      <PanelHeader
        title="Kontaktlar"
        subtitle={`${contacts.length} ta kontakt · ${onlineCount} online`}
        actions={<IconButton icon={UserPlus} label="Kontakt qo‘shish" onClick={() => openModal('contact')} />}
      />
      <div className="space-y-3 px-4 pb-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Ism yoki username..." />
        <Chips
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Hammasi' },
            { value: 'online', label: 'Online', count: onlineCount },
          ]}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {contacts.length === 0 ? (
          <EmptyState
            icon={Contact}
            title="Kontaktlar yo‘q"
            description="Do‘stingizni username yoki ismi bo‘yicha topib qo‘shing"
            action={
              <Button icon={UserPlus} onClick={() => openModal('contact')}>
                Kontakt qo‘shish
              </Button>
            }
          />
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-sm text-muted">
            <SearchX className="size-10 text-subtle" />
            <p className="font-semibold text-fg">Hech kim topilmadi</p>
            {q ? <p>“{query}” bo‘yicha natija yo‘q</p> : <p>Hozir online kontaktlar yo‘q</p>}
          </div>
        ) : (
          groups.map(([letter, list]) => (
            <div key={letter}>
              <p className="sticky top-0 z-[1] bg-panel/95 px-3 pt-2 pb-1 text-xs font-bold text-link backdrop-blur">{letter}</p>
              {list.map((c) => (
                <div
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/contacts/${c.id}`)}
                  onKeyDown={(e) => e.key === 'Enter' && navigate(`/contacts/${c.id}`)}
                  className={cn(
                    'group flex cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
                    activeId === c.id ? 'bg-accent/15' : 'hover:bg-hover',
                  )}
                >
                  <Avatar src={c.avatar} name={c.name} size={48} online={c.online} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">
                        <Highlight text={c.name} query={query} />
                      </span>
                      <PremiumBadge size={14} />
                    </p>
                    <p className={cn('truncate text-[13px]', c.online ? 'font-medium text-link' : 'text-muted')}>
                      {c.online ? 'online' : `oxirgi marta ${formatLastSeen(c.lastSeen)}`}
                    </p>
                  </div>
                  <IconButton
                    icon={MessageCircle}
                    size="sm"
                    label="Xabar yozish"
                    onClick={(e) => {
                      e.stopPropagation()
                      goToChat(c.id)
                    }}
                    className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                  />
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </>
  )
}

function DetailCard({ title, children, action }) {
  return (
    <div className="rounded-3xl border border-line bg-panel p-2">
      <div className="flex items-center justify-between px-3 pt-2 pb-1">
        <p className="text-xs font-bold tracking-wider text-subtle uppercase">{title}</p>
        {action}
      </div>
      {children}
    </div>
  )
}

function Row({ icon: Icon, label, value, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn('flex w-full items-center gap-4 rounded-2xl px-3 py-3 text-left', onClick && 'transition-colors hover:bg-hover')}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-link">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium break-words">{value}</p>
        <p className="text-xs text-muted">{label}</p>
      </div>
    </Tag>
  )
}

function ContactDetail({ contact }) {
  const { chats, messages, hasMore, openPrivateChat, goToChat, addContact, deleteContact } = useChat()
  const { startCall } = useCall()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()

  const privateChat = chats.find((c) => c.type === 'private' && c.contactId === contact.id)
  const msgs = privateChat ? (messages[privateChat.id] ?? []) : []
  const plus = privateChat && hasMore[privateChat.id] ? '+' : '' // eski xabarlar hali yuklanmagan
  const commonGroups = chats.filter((c) => c.type === 'group' && c.members.includes(contact.id))
  const stats = [
    { icon: MessagesSquare, label: 'Xabarlar', value: `${msgs.filter((m) => !m.type).length}${plus}` },
    { icon: Image, label: 'Rasmlar', value: `${msgs.filter((m) => m.attachment?.kind === 'image').length}${plus}` },
    { icon: Users, label: 'Umumiy guruh', value: commonGroups.length },
  ]

  const copy = async (text, what) => {
    if (await copyText(text)) toast.success(`${what} nusxalandi`, text)
  }

  const onDelete = async () => {
    const ok = await confirm({
      title: 'Kontaktni o‘chirish',
      message: `${contact.name} kontaktlaringizdan olib tashlanadi. U bilan chatingiz saqlanib qoladi.`,
      confirmText: 'O‘chirish',
      danger: true,
    })
    if (!ok || !(await deleteContact(contact.id))) return
    toast.success('Kontakt o‘chirildi', contact.name)
    navigate('/contacts')
  }

  const onAdd = async () => {
    if (await addContact(contact.id)) toast.success('Kontakt qo‘shildi', contact.name)
  }
  const call = async (video) => startCall(await openPrivateChat(contact.id), video)

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-app">
      <header className="flex h-[68px] shrink-0 items-center gap-2 border-b border-line bg-panel px-2 md:hidden">
        <IconButton icon={ArrowLeft} label="Orqaga" onClick={() => navigate('/contacts')} />
        <p className="flex-1 truncate font-bold">Profil</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl animate-fade-in px-4 py-6 sm:px-6">
          <div className="overflow-hidden rounded-[32px] border border-line bg-panel">
            <div className="relative h-32 bg-linear-to-br from-accent via-accent/70 to-[#7c6cf6] sm:h-40">
              <div className="wall-dots absolute inset-0 opacity-40" />
            </div>
            <div className="px-5 pb-6 sm:px-8">
              <div className="-mt-14 flex items-end justify-between gap-3">
                <div className="rounded-full bg-panel p-1.5">
                  <Avatar src={contact.avatar} name={contact.name} size={112} online={contact.online} />
                </div>
                {contact.isContact && (
                  <div className="mb-2 hidden md:flex">
                    <IconButton icon={Trash2} label="Kontaktni o‘chirish" variant="surface" onClick={onDelete} className="hover:text-danger" />
                  </div>
                )}
              </div>
              <h2 className="mt-3 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
                {contact.name}
                <PremiumBadge size={20} />
              </h2>
              <p className="text-sm text-muted">
                @{contact.username} ·{' '}
                <span className={contact.online ? 'font-semibold text-link' : ''}>{contact.online ? 'online' : `oxirgi marta ${formatLastSeen(contact.lastSeen)}`}</span>
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Button icon={MessageCircle} onClick={() => goToChat(contact.id)} className="flex-1 sm:flex-none">
                  Xabar yozish
                </Button>
                <Button variant="secondary" icon={Phone} onClick={() => call(false)}>
                  <span className="hidden sm:inline">Qo‘ng‘iroq</span>
                </Button>
                <Button variant="secondary" icon={Video} onClick={() => call(true)}>
                  <span className="hidden sm:inline">Video</span>
                </Button>
                {!contact.isContact && (
                  <Button variant="soft" icon={UserPlus} onClick={onAdd}>
                    Kontaktga qo‘shish
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-3xl border border-line bg-panel p-4 text-center">
                <s.icon className="mx-auto mb-1.5 size-5 text-link" />
                <p className="text-xl font-extrabold">{s.value}</p>
                <p className="text-xs text-muted">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-4">
            <DetailCard title="Ma’lumotlar">
              <Row icon={AtSign} label="Username · nusxa olish" value={`@${contact.username}`} onClick={() => copy(`@${contact.username}`, 'Username')} />
              {contact.bio && <Row icon={Info} label="Bio" value={contact.bio} />}
              <Row icon={CalendarDays} label="Chatly’ga qo‘shilgan sana" value={formatDate(contact.createdAt)} />
            </DetailCard>

            <DetailCard title={`Umumiy guruhlar · ${commonGroups.length}`}>
              {commonGroups.length === 0 ? (
                <p className="px-3 pt-1 pb-3 text-sm text-muted">Umumiy guruhlar yo‘q</p>
              ) : (
                commonGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => navigate(`/groups/${g.id}`)}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-hover"
                  >
                    <Avatar src={g.avatar} name={g.name} size={42} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{g.name}</p>
                      <p className="text-xs text-muted">{g.members.length + 1} a’zo</p>
                    </div>
                    <ChevronRight className="size-5 text-subtle" />
                  </button>
                ))
              )}
            </DetailCard>

            {contact.isContact && (
              <Button variant="danger-soft" icon={Trash2} block onClick={onDelete} className="md:hidden">
                Kontaktni o‘chirish
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ContactsPage() {
  const { contactId } = useParams()
  const { contactsById } = useChat()
  const { openModal } = useLayout()
  const contact = contactId ? contactsById[contactId] : null

  if (contactId && !contact) return <Navigate to="/contacts" replace />

  return (
    <SplitView
      showDetail={!!contact}
      list={<ContactList activeId={contactId} />}
      detail={
        contact ? (
          <ContactDetail key={contact.id} contact={contact} />
        ) : (
          <DetailBackdrop>
            <EmptyState
              icon={Contact}
              title="Kontaktni tanlang"
              description="Kontakt ma’lumotlarini ko‘rish uchun ro‘yxatdan tanlang yoki yangi kontakt qo‘shing"
              action={
                <Button icon={UserPlus} onClick={() => openModal('contact')}>
                  Yangi kontakt
                </Button>
              }
            />
          </DetailBackdrop>
        )
      }
    />
  )
}
