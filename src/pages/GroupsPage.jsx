import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bell,
  CalendarDays,
  Image,
  LogOut,
  MessageCircle,
  MessagesSquare,
  Pencil,
  Plus,
  SearchX,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  UsersRound,
  Wifi,
} from 'lucide-react'
import { DetailBackdrop, PanelHeader, SplitView } from '../components/layout/SplitView'
import { useLayout } from '../components/layout/AppLayout'
import Avatar from '../components/ui/Avatar'
import PremiumBadge from '../components/ui/PremiumBadge'
import { Button, IconButton } from '../components/ui/Button'
import { SearchInput } from '../components/ui/Input'
import { Badge, Switch } from '../components/ui/Controls'
import { EmptyState } from '../components/ui/EmptyState'
import { useConfirm } from '../components/ui/Confirm'
import { useToast } from '../components/ui/Toast'
import { Highlight } from '../components/chat/RichText'
import { OwnerTag } from '../components/chat/InfoPanel'
import { AddMembersModal, EditGroupModal } from '../components/modals/GroupModals'
import { useChat } from '../store/chat'
import { resolveAvatar } from '../lib/avatar'
import { cn, formatDate, formatLastSeen, formatListTime, normalize } from '../lib/utils'

function GroupList({ activeId }) {
  const { chatList, contactsById } = useChat()
  const { openModal } = useLayout()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const q = normalize(query)

  const groups = useMemo(() => chatList.filter((i) => i.chat.type === 'group'), [chatList])
  const filtered = groups.filter((i) => !q || normalize(i.title).includes(q) || normalize(i.chat.description).includes(q))

  return (
    <>
      <PanelHeader
        title="Guruhlar"
        subtitle={`${groups.length} ta guruh`}
        actions={<IconButton icon={Plus} label="Guruh yaratish" onClick={() => openModal('createGroup')} />}
      />
      <div className="px-4 pb-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Guruhlarni qidirish..." />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <button
          type="button"
          onClick={() => openModal('createGroup')}
          className="mb-1 flex w-full items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition-colors hover:bg-hover"
        >
          <span className="grid size-12 place-items-center rounded-full bg-accent/15 text-link">
            <Plus className="size-6" />
          </span>
          <div>
            <p className="font-semibold text-link">Yangi guruh yaratish</p>
            <p className="text-[13px] text-muted">Do‘stlaringizni bir joyga to‘plang</p>
          </div>
        </button>

        {groups.length === 0 ? (
          <EmptyState icon={UsersRound} title="Guruhlar yo‘q" description="Birinchi guruhingizni yarating" />
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-sm text-muted">
            <SearchX className="size-10 text-subtle" />
            <p className="font-semibold text-fg">Guruh topilmadi</p>
          </div>
        ) : (
          filtered.map(({ chat, title, time }) => {
            const members = chat.members.map((id) => contactsById[id]).filter(Boolean)
            const online = members.filter((m) => m.online).length + 1 // o‘zi ham
            return (
              <div
                key={chat.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/groups/${chat.id}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/groups/${chat.id}`)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
                  activeId === chat.id ? 'bg-accent/15' : 'hover:bg-hover',
                )}
              >
                <Avatar src={chat.avatar} name={title} size={50} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold">
                      <Highlight text={title} query={query} />
                    </p>
                    <span className="ml-auto shrink-0 text-[11.5px] text-muted">{formatListTime(time)}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-[13px] text-muted">
                      {members.length + 1} a’zo{online > 1 && <span className="text-link"> · {online} online</span>}
                    </p>
                    <Badge count={chat.unread} muted={chat.muted} />
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </>
  )
}

function GroupDetail({ group }) {
  const { me, messages, hasMore, contactsById, goToChat, removeMember, deleteChat, deleteGroup, toggleMute } = useChat()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const [modal, setModal] = useState(null)

  const members = group.members.map((id) => contactsById[id]).filter(Boolean)
  const msgs = messages[group.id] ?? []
  const plus = hasMore[group.id] ? '+' : '' // eski xabarlar hali yuklanmagan
  const av = resolveAvatar(group.avatar)
  const cover = av.kind === 'gradient' ? `linear-gradient(135deg, ${av.colors[0]}, ${av.colors[1]})` : undefined
  const stats = [
    { icon: Users, label: 'A’zolar', value: members.length + 1 },
    { icon: Wifi, label: 'Online', value: members.filter((m) => m.online).length + 1 },
    { icon: MessagesSquare, label: 'Xabarlar', value: `${msgs.filter((m) => !m.type).length}${plus}` },
    { icon: Image, label: 'Media', value: `${msgs.filter((m) => m.attachment?.kind === 'image').length}${plus}` },
  ]

  const onRemove = async (c) => {
    if (await confirm({ title: 'A’zoni chiqarish', message: `${c.name} «${group.name}» guruhidan chiqariladi.`, confirmText: 'Chiqarish', danger: true })) {
      if (await removeMember(group.id, c.id)) toast.success(`${c.name} guruhdan chiqarildi`)
    }
  }

  const onDelete = async () => {
    const ok = await confirm({
      title: 'Guruhni o‘chirish',
      message: `«${group.name}» guruhi va undagi barcha xabarlar hamma a’zolar uchun o‘chadi. Bu amalni qaytarib bo‘lmaydi.`,
      confirmText: 'O‘chirish',
      danger: true,
    })
    if (ok && (await deleteGroup(group.id))) toast.success('Guruh o‘chirildi', group.name)
  }

  const onLeave = async () => {
    const ok = await confirm({
      title: 'Guruhni tark etish',
      message: `«${group.name}» guruhidan chiqasiz.${group.isOwner && members.length ? ' Guruh egaligi boshqa a’zoga o‘tadi.' : ''}`,
      confirmText: 'Tark etish',
      danger: true,
    })
    if (ok && (await deleteChat(group.id))) toast.success('Guruhdan chiqdingiz', group.name)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-app">
      <header className="flex h-[68px] shrink-0 items-center gap-2 border-b border-line bg-panel px-2 md:hidden">
        <IconButton icon={ArrowLeft} label="Orqaga" onClick={() => navigate('/groups')} />
        <p className="flex-1 truncate font-bold">Guruh</p>
        {group.isOwner && <IconButton icon={Pencil} label="Tahrirlash" onClick={() => setModal('edit')} />}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl animate-fade-in px-4 py-6 sm:px-6">
          <div className="overflow-hidden rounded-[32px] border border-line bg-panel">
            <div className="relative h-32 bg-linear-to-br from-accent to-[#7c6cf6] sm:h-40" style={cover ? { background: cover } : undefined}>
              <div className="wall-dots absolute inset-0 opacity-40" />
            </div>
            <div className="px-5 pb-6 sm:px-8">
              <div className="-mt-14 flex items-end justify-between gap-3">
                <div className="rounded-full bg-panel p-1.5">
                  <Avatar src={group.avatar} name={group.name} size={112} />
                </div>
                {group.isOwner && (
                  <div className="mb-2 hidden gap-1 md:flex">
                    <IconButton icon={Pencil} label="Tahrirlash" variant="surface" onClick={() => setModal('edit')} />
                    <IconButton icon={Trash2} label="Guruhni o‘chirish" variant="surface" onClick={onDelete} className="hover:text-danger" />
                  </div>
                )}
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight">{group.name}</h2>
              {group.description && <p className="mt-1 text-[15px] text-muted">{group.description}</p>}
              <p className="mt-2 flex items-center gap-1.5 text-xs text-subtle">
                <CalendarDays className="size-3.5" /> Yaratilgan: {formatDate(group.createdAt)}
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Button icon={MessageCircle} onClick={() => navigate(`/chats/${group.id}`)} className="flex-1 sm:flex-none">
                  Chatni ochish
                </Button>
                <Button variant="secondary" icon={UserPlus} onClick={() => setModal('add')}>
                  <span className="hidden sm:inline">A’zo qo‘shish</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
            {stats.map((s) => (
              <div key={s.label} className="rounded-3xl border border-line bg-panel px-1 py-4 text-center">
                <s.icon className="mx-auto mb-1.5 size-5 text-link" />
                <p className="text-xl font-extrabold">{s.value}</p>
                <p className="truncate text-xs text-muted">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-3xl border border-line bg-panel p-2">
            <div className="flex items-center gap-4 rounded-2xl px-3 py-3">
              <span className="grid size-10 place-items-center rounded-xl bg-accent/12 text-link">
                <Bell className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">Bildirishnomalar</p>
                <p className="text-xs text-muted">{group.muted ? 'Guruh ovozsiz qilingan' : 'Yangi xabarlar haqida xabar beriladi'}</p>
              </div>
              <Switch checked={!group.muted} onChange={() => toggleMute(group.id)} label="Bildirishnomalar" />
            </div>
          </div>

          <div className="mt-4 rounded-3xl border border-line bg-panel p-2">
            <div className="flex items-center justify-between px-3 pt-2 pb-1">
              <p className="text-xs font-bold tracking-wider text-subtle uppercase">A’zolar · {members.length + 1}</p>
              <button type="button" onClick={() => setModal('add')} className="flex items-center gap-1 text-[13px] font-semibold text-link hover:underline">
                <UserPlus className="size-4" /> Qo‘shish
              </button>
            </div>
            <div className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
              <Avatar src={me.avatar} name={me.name} size={44} online />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{me.name} (siz)</span>
                  <PremiumBadge size={14} />
                </p>
                <p className="text-xs text-link">online</p>
              </div>
              {group.isOwner && <OwnerTag />}
            </div>
            {members.map((c) => (
              <div key={c.id} className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-hover">
                <Avatar src={c.avatar} name={c.name} size={44} online={c.online} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <span className="truncate">{c.name}</span>
                    <PremiumBadge size={14} />
                  </p>
                  <p className={cn('truncate text-xs', c.online ? 'text-link' : 'text-muted')}>{c.online ? 'online' : `oxirgi marta ${formatLastSeen(c.lastSeen)}`}</p>
                </div>
                {group.ownerId === c.id && <OwnerTag />}
                <IconButton icon={MessageCircle} size="sm" label="Xabar yozish" onClick={() => goToChat(c.id)} />
                {group.isOwner && <IconButton icon={UserMinus} size="sm" variant="danger" label="Guruhdan chiqarish" onClick={() => onRemove(c)} />}
              </div>
            ))}
            {members.length === 0 && <p className="px-3 pb-3 text-sm text-muted">Guruhda sizdan boshqa a’zo yo‘q</p>}
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <Button variant="danger-soft" icon={LogOut} block onClick={onLeave}>
              Guruhni tark etish
            </Button>
            {group.isOwner && (
              <Button variant="danger-soft" icon={Trash2} block onClick={onDelete}>
                Guruhni o‘chirish
              </Button>
            )}
          </div>
        </div>
      </div>

      {modal === 'edit' && <EditGroupModal chatId={group.id} onClose={() => setModal(null)} />}
      {modal === 'add' && <AddMembersModal chatId={group.id} onClose={() => setModal(null)} />}
    </div>
  )
}

export default function GroupsPage() {
  const { groupId } = useParams()
  const { chats } = useChat()
  const { openModal } = useLayout()
  const group = groupId ? chats.find((c) => c.id === groupId && c.type === 'group') : null

  if (groupId && !group) return <Navigate to="/groups" replace />

  return (
    <SplitView
      showDetail={!!group}
      list={<GroupList activeId={groupId} />}
      detail={
        group ? (
          <GroupDetail key={group.id} group={group} />
        ) : (
          <DetailBackdrop>
            <EmptyState
              icon={UsersRound}
              title="Guruhni tanlang"
              description="Guruh a’zolari va sozlamalarini ko‘rish uchun ro‘yxatdan tanlang"
              action={
                <Button icon={Plus} onClick={() => openModal('createGroup')}>
                  Guruh yaratish
                </Button>
              }
            />
          </DetailBackdrop>
        )
      }
    />
  )
}
