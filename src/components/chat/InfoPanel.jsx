import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AtSign,
  Bell,
  BellOff,
  CalendarDays,
  Crown,
  Download,
  Eraser,
  FileText,
  ImageOff,
  Info,
  LogOut,
  Pencil,
  Phone,
  Search,
  Trash2,
  UserMinus,
  UserPlus,
  UserRound,
  Video,
  X,
} from 'lucide-react'
import Avatar from '../ui/Avatar'
import PremiumBadge from '../ui/PremiumBadge'
import { IconButton } from '../ui/Button'
import { Chips, Switch } from '../ui/Controls'
import { useConfirm } from '../ui/Confirm'
import { useToast } from '../ui/Toast'
import { AddMembersModal, EditGroupModal } from '../modals/GroupModals'
import { useChat } from '../../store/chat'
import { useCall } from '../../store/call'
import { downloadAttachment } from '../../lib/files'
import { FileImage } from './FileImage'
import { cn, copyText, formatBytes, formatDate, formatLastSeen, formatListTime } from '../../lib/utils'

function ActionTile({ icon: Icon, label, onClick, active, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex flex-col items-center gap-1.5 rounded-2xl py-3 text-xs font-semibold transition-colors disabled:opacity-40',
        active ? 'bg-accent/15 text-link' : 'bg-surface text-muted hover:bg-hover hover:text-fg',
      )}
    >
      <Icon className="size-5" />
      <span className="max-w-full truncate px-1">{label}</span>
    </button>
  )
}

function InfoRow({ icon: Icon, label, value, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn('flex w-full items-start gap-4 rounded-xl px-3 py-2.5 text-left', onClick && 'transition-colors hover:bg-hover')}
    >
      <Icon className="mt-0.5 size-5 shrink-0 text-muted" />
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] break-words">{value}</p>
        <p className="text-xs text-muted">{label}</p>
      </div>
    </Tag>
  )
}

/** Guruh egasi belgisi */
export function OwnerTag() {
  return (
    <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-500">
      <Crown className="size-3" /> admin
    </span>
  )
}

/**
 * Chat haqida ma’lumot paneli. Katta ekranda o‘ng ustun, kichik ekranlarda ustma-ust chiqadigan panel.
 */
export default function InfoPanel({ chat, overlay, onClose, onOpenImage, onSearch }) {
  const { me, messages, contactsById, toggleMute, clearChat, deleteChat, removeMember, goToChat } = useChat()
  const { startCall } = useCall()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const toast = useToast()
  const [tab, setTab] = useState('media')
  const [modal, setModal] = useState(null)

  const isGroup = chat.type === 'group'
  const contact = isGroup ? null : contactsById[chat.contactId]
  const title = isGroup ? chat.name : (contact?.name ?? 'O‘chirilgan akkaunt')
  const list = messages[chat.id] ?? []
  const images = list.filter((m) => m.attachment?.kind === 'image')
  const files = list.filter((m) => m.attachment?.kind === 'file')
  const members = isGroup ? chat.members.map((id) => contactsById[id]).filter(Boolean) : []
  const onlineCount = members.filter((m) => m.online).length

  const status = isGroup
    ? `${members.length + 1} a’zo, ${onlineCount} online`
    : contact?.online
      ? 'online'
      : contact
        ? `oxirgi marta ${formatLastSeen(contact.lastSeen)}`
        : ''

  const copy = async (text, what) => {
    if (await copyText(text)) toast.success(`${what} nusxalandi`, text)
  }

  const onClear = async () => {
    if (await confirm({ title: 'Tarixni tozalash', message: `«${title}» chatidagi xabarlar faqat sizda o‘chadi, boshqalarda qoladi.`, confirmText: 'Tozalash', danger: true })) {
      if (await clearChat(chat.id)) toast.success('Chat tarixi tozalandi')
    }
  }

  const onDelete = async () => {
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

  const onRemoveMember = async (c) => {
    if (await confirm({ title: 'A’zoni chiqarish', message: `${c.name} guruhdan chiqariladi.`, confirmText: 'Chiqarish', danger: true })) {
      if (await removeMember(chat.id, c.id)) toast.success(`${c.name} guruhdan chiqarildi`)
    }
  }

  const content = (
    <>
      <div className="flex h-[68px] shrink-0 items-center gap-2 border-b border-line px-4">
        <h3 className="flex-1 text-[17px] font-bold">{isGroup ? 'Guruh ma’lumotlari' : 'Suhbatdosh haqida'}</h3>
        {isGroup && chat.isOwner && <IconButton icon={Pencil} label="Tahrirlash" onClick={() => setModal('edit')} />}
        <IconButton icon={X} label="Yopish" onClick={onClose} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col items-center px-5 pt-7 pb-5 text-center">
          <Avatar src={isGroup ? chat.avatar : contact?.avatar} name={title} size={108} online={!!contact?.online} />
          <h2 className="mt-4 flex items-center justify-center gap-2 text-xl font-bold tracking-tight">
            {title}
            {contact && <PremiumBadge size={18} />}
          </h2>
          <p className={cn('mt-0.5 text-sm', contact?.online ? 'font-medium text-link' : 'text-muted')}>{status}</p>

          <div className={cn('mt-5 grid w-full gap-2', isGroup ? 'grid-cols-3' : 'grid-cols-4')}>
            {!isGroup && (
              <>
                <ActionTile icon={Phone} label="Audio" onClick={() => startCall(chat.id, false)} disabled={!contact} />
                <ActionTile icon={Video} label="Video" onClick={() => startCall(chat.id, true)} disabled={!contact} />
              </>
            )}
            <ActionTile icon={chat.muted ? BellOff : Bell} label={chat.muted ? 'Ovozsiz' : 'Ovozli'} active={chat.muted} onClick={() => toggleMute(chat.id)} />
            {isGroup && <ActionTile icon={UserPlus} label="Qo‘shish" onClick={() => setModal('add')} />}
            <ActionTile icon={Search} label="Qidirish" onClick={onSearch} />
          </div>
        </div>

        <div className="space-y-1 border-t border-line px-2 py-3">
          {!isGroup && contact && (
            <>
              <InfoRow icon={AtSign} label="Username · nusxa olish uchun bosing" value={`@${contact.username}`} onClick={() => copy(`@${contact.username}`, 'Username')} />
              {contact.bio && <InfoRow icon={Info} label="Bio" value={contact.bio} />}
              <InfoRow icon={UserRound} label="To‘liq ma’lumot" value="Profilni ko‘rish" onClick={() => navigate(`/contacts/${contact.id}`)} />
            </>
          )}
          {isGroup && (
            <>
              {chat.description && <InfoRow icon={Info} label="Tavsif" value={chat.description} />}
              <InfoRow icon={CalendarDays} label="Yaratilgan sana" value={formatDate(chat.createdAt)} />
            </>
          )}
          <div className="flex items-center gap-4 rounded-xl px-3 py-2.5">
            <Bell className="size-5 shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px]">Bildirishnomalar</p>
              <p className="text-xs text-muted">{chat.muted ? 'O‘chirilgan' : 'Yoqilgan'}</p>
            </div>
            <Switch checked={!chat.muted} onChange={() => toggleMute(chat.id)} label="Bildirishnomalar" />
          </div>
        </div>

        {isGroup && (
          <div className="border-t border-line px-2 py-3">
            <div className="flex items-center justify-between px-3 pb-2">
              <p className="text-sm font-bold">A’zolar · {members.length + 1}</p>
              <button type="button" onClick={() => setModal('add')} className="flex items-center gap-1 text-[13px] font-semibold text-link hover:underline">
                <UserPlus className="size-4" /> Qo‘shish
              </button>
            </div>
            <div className="flex items-center gap-3 rounded-xl px-3 py-2">
              <Avatar src={me.avatar} name={me.name} size={40} online />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{me.name} (siz)</span>
                  <PremiumBadge size={14} />
                </p>
                <p className="text-xs text-link">online</p>
              </div>
              {chat.isOwner && <OwnerTag />}
            </div>
            {members.map((c) => (
              <div key={c.id} className="group flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-hover">
                <button type="button" onClick={() => goToChat(c.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <Avatar src={c.avatar} name={c.name} size={40} online={c.online} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{c.name}</span>
                      <PremiumBadge size={14} />
                    </p>
                    <p className={cn('truncate text-xs', c.online ? 'text-link' : 'text-muted')}>{c.online ? 'online' : `oxirgi marta ${formatLastSeen(c.lastSeen)}`}</p>
                  </div>
                </button>
                {chat.ownerId === c.id && <OwnerTag />}
                {chat.isOwner && (
                <IconButton
                  icon={UserMinus}
                  size="sm"
                  variant="danger"
                  label="Guruhdan chiqarish"
                  onClick={() => onRemoveMember(c)}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                />
                )}
              </div>
            ))}
          </div>
        )}

        <div className="border-t border-line px-4 py-4">
          <Chips
            value={tab}
            onChange={setTab}
            options={[
              { value: 'media', label: `Media · ${images.length}` },
              { value: 'files', label: `Fayllar · ${files.length}` },
            ]}
            className="mb-3"
          />
          {tab === 'media' &&
            (images.length ? (
              <div className="grid grid-cols-3 gap-1.5">
                {images.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onOpenImage(m.id)}
                    className="aspect-square overflow-hidden rounded-xl bg-surface transition-opacity hover:opacity-85"
                  >
                    <FileImage attachment={m.attachment} className="size-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted">
                <ImageOff className="size-8 text-subtle" />
                Hali rasmlar yo‘q
              </div>
            ))}
          {tab === 'files' &&
            (files.length ? (
              <div className="space-y-1.5">
                {files.map((m) => (
                  <div key={m.id} className="flex items-center gap-3 rounded-xl bg-surface p-2.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent/15 text-link">
                      <FileText className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{m.attachment.name}</p>
                      <p className="text-xs text-muted">
                        {formatBytes(m.attachment.size)} · {formatListTime(m.createdAt)}
                      </p>
                    </div>
                    <IconButton icon={Download} size="sm" label="Yuklab olish" onClick={() => downloadAttachment(m.attachment)} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted">
                <FileText className="size-8 text-subtle" />
                Hali fayllar yo‘q
              </div>
            ))}
        </div>

        <div className="space-y-1 border-t border-line px-2 py-3">
          <button type="button" onClick={onClear} className="flex w-full items-center gap-4 rounded-xl px-3 py-2.5 text-left text-[14.5px] transition-colors hover:bg-hover">
            <Eraser className="size-5 text-muted" /> Tarixni tozalash
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="flex w-full items-center gap-4 rounded-xl px-3 py-2.5 text-left text-[14.5px] text-danger transition-colors hover:bg-danger/10"
          >
            {isGroup ? <LogOut className="size-5" /> : <Trash2 className="size-5" />}
            {isGroup ? 'Guruhni tark etish' : 'Chatni o‘chirish'}
          </button>
        </div>
      </div>

      {modal === 'edit' && <EditGroupModal chatId={chat.id} onClose={() => setModal(null)} />}
      {modal === 'add' && <AddMembersModal chatId={chat.id} onClose={() => setModal(null)} />}
    </>
  )

  if (overlay) {
    return (
      <div className="fixed inset-0 z-40 flex justify-end">
        <div className="absolute inset-0 animate-fade-in bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
        <aside className="relative flex h-full w-full animate-slide-in-right flex-col bg-panel shadow-2xl sm:w-[380px] sm:border-l sm:border-line">{content}</aside>
      </div>
    )
  }

  return <aside className="flex w-[340px] shrink-0 animate-slide-in-right flex-col border-l border-line bg-panel 2xl:w-[380px]">{content}</aside>
}
