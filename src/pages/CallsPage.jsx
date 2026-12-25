import { useMemo, useState } from 'react'
import { Clock, Phone, PhoneCall, PhoneIncoming, PhoneMissed, PhoneOff, PhoneOutgoing, Trash2, UserPlus, Video, X } from 'lucide-react'
import { DetailBackdrop, PanelHeader, SplitView } from '../components/layout/SplitView'
import { useLayout } from '../components/layout/AppLayout'
import Avatar from '../components/ui/Avatar'
import { Button, IconButton } from '../components/ui/Button'
import { Chips } from '../components/ui/Controls'
import { EmptyState } from '../components/ui/EmptyState'
import { useConfirm } from '../components/ui/Confirm'
import { useToast } from '../components/ui/Toast'
import { useChat } from '../store/chat'
import { useCall } from '../store/call'
import { callText, cn, firstName, formatCallTime, formatDuration } from '../lib/utils'

function useCallTarget() {
  const { contactsById, openPrivateChat, goToChat } = useChat()
  const { startCall } = useCall()
  return (rec) => {
    const contact = contactsById[rec.contactId]
    return {
      title: contact?.name ?? 'O‘chirilgan akkaunt',
      avatar: contact?.avatar,
      available: !!contact,
      open: () => goToChat(contact.id),
      call: async (video) => startCall(await openPrivateChat(contact.id), video),
    }
  }
}

function CallList() {
  const { calls, clearCalls, deleteCall } = useChat()
  const { openModal } = useLayout()
  const confirm = useConfirm()
  const toast = useToast()
  const target = useCallTarget()
  const [filter, setFilter] = useState('all')

  const missed = calls.filter((c) => c.status === 'missed')
  const list = filter === 'missed' ? missed : calls

  const onClear = async () => {
    if (await confirm({ title: 'Tarixni tozalash', message: 'Qo‘ng‘iroqlar tarixi faqat sizda o‘chadi.', confirmText: 'Tozalash', danger: true })) {
      if (await clearCalls()) toast.success('Qo‘ng‘iroqlar tarixi tozalandi')
    }
  }

  return (
    <>
      <PanelHeader
        title="Qo‘ng‘iroqlar"
        subtitle={`${calls.length} ta yozuv`}
        actions={
          <>
            <IconButton icon={PhoneCall} label="Yangi qo‘ng‘iroq" onClick={() => openModal('quickCall')} />
            <IconButton icon={Trash2} label="Tarixni tozalash" onClick={onClear} disabled={!calls.length} />
          </>
        }
      />
      <div className="px-4 pb-3">
        <Chips
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Hammasi' },
            { value: 'missed', label: 'O‘tkazib yuborilgan', count: missed.length },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {list.length === 0 ? (
          <EmptyState
            icon={PhoneOff}
            title={filter === 'missed' ? 'O‘tkazib yuborilganlar yo‘q' : 'Qo‘ng‘iroqlar yo‘q'}
            description="Kontaktlaringizga audio yoki video qo‘ng‘iroq qiling"
            action={
              <Button icon={PhoneCall} onClick={() => openModal('quickCall')}>
                Qo‘ng‘iroq qilish
              </Button>
            }
          />
        ) : (
          list.map((rec) => {
            const t = target(rec)
            const isMissed = rec.status === 'missed' || rec.status === 'no_answer'
            const DirIcon = rec.direction === 'incoming' ? (rec.status === 'missed' ? PhoneMissed : PhoneIncoming) : PhoneOutgoing
            return (
              <div key={rec.id} className="group flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-colors hover:bg-hover">
                <button
                  type="button"
                  onClick={t.open}
                  disabled={!t.available}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <Avatar src={t.avatar} name={t.title} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className={cn('truncate font-semibold', isMissed && 'text-danger')}>{t.title}</p>
                    <p className="flex items-center gap-1.5 truncate text-[13px] text-muted">
                      <DirIcon className={cn('size-3.5 shrink-0', isMissed ? 'text-danger' : 'text-emerald-500')} />
                      <span className="truncate">
                        {formatCallTime(rec.at)}
                        {rec.duration > 0 && ` · ${formatDuration(rec.duration)}`}
                      </span>
                    </p>
                  </div>
                </button>
                <IconButton
                  icon={X}
                  size="sm"
                  label="Yozuvni o‘chirish"
                  onClick={() => deleteCall(rec.id)}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden"
                />
                <IconButton
                  icon={rec.video ? Video : Phone}
                  label={`Qayta qo‘ng‘iroq: ${callText(rec)}`}
                  onClick={() => t.call(rec.video)}
                  disabled={!t.available}
                  className="text-link"
                />
              </div>
            )
          })
        )}
      </div>
    </>
  )
}

function QuickDial() {
  const { contacts, calls, openPrivateChat } = useChat()
  const { startCall } = useCall()
  const dial = async (id, video) => startCall(await openPrivateChat(id), video)
  const { openModal } = useLayout()
  const favorites = useMemo(
    () => [...contacts].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)).slice(0, 8),
    [contacts],
  )
  const totalDuration = calls.reduce((s, c) => s + (c.duration || 0), 0)
  const stats = [
    { icon: PhoneCall, label: 'Jami', value: calls.length },
    { icon: Clock, label: 'Davomiylik', value: formatDuration(totalDuration) },
    { icon: PhoneMissed, label: 'O‘tkazilgan', value: calls.filter((c) => c.status === 'missed').length },
  ]

  return (
    <DetailBackdrop>
      <div className="m-4 w-full max-w-xl animate-scale-in rounded-[32px] border border-line bg-panel/90 p-6 shadow-2xl shadow-black/10 backdrop-blur-xl sm:p-8">
        <h2 className="text-xl font-extrabold tracking-tight">Tezkor qo‘ng‘iroq</h2>
        <p className="mt-1 text-sm text-muted">Bir bosishda audio yoki video qo‘ng‘iroq qiling</p>

        <div className="mt-5 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl bg-surface px-2 py-3 text-center">
              <s.icon className="mx-auto mb-1 size-4 text-link" />
              <p className="text-lg font-extrabold tabular-nums">{s.value}</p>
              <p className="text-xs text-muted">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {favorites.map((c) => (
            <div key={c.id} className="flex flex-col items-center rounded-2xl bg-surface p-3 text-center">
              <Avatar src={c.avatar} name={c.name} size={52} online={c.online} dotClassName="ring-surface" />
              <p className="mt-2 w-full truncate text-sm font-semibold">{firstName(c.name)}</p>
              <div className="mt-2 flex gap-1">
                <IconButton icon={Phone} size="sm" label={`${c.name}ga qo‘ng‘iroq`} onClick={() => dial(c.id, false)} className="text-link" />
                <IconButton icon={Video} size="sm" label={`${c.name}ga video qo‘ng‘iroq`} onClick={() => dial(c.id, true)} className="text-link" />
              </div>
            </div>
          ))}
        </div>
        {contacts.length ? (
          <Button variant="soft" block className="mt-5" icon={PhoneCall} onClick={() => openModal('quickCall')}>
            Barcha kontaktlar
          </Button>
        ) : (
          <Button variant="soft" block icon={UserPlus} onClick={() => openModal('contact')}>
            Kontakt qo‘shish
          </Button>
        )}
      </div>
    </DetailBackdrop>
  )
}

export default function CallsPage() {
  return <SplitView showDetail={false} list={<CallList />} detail={<QuickDial />} />
}
