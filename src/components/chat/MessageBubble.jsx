import { forwardRef, memo, useRef, useState } from 'react'
import {
  Check,
  CheckCheck,
  CircleAlert,
  Clock,
  Copy,
  Download,
  EllipsisVertical,
  FileText,
  Pencil,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Reply,
  RotateCw,
  SmilePlus,
  SquareCheck,
  Trash2,
  Video,
} from 'lucide-react'
import Avatar from '../ui/Avatar'
import { Menu } from '../ui/Menu'
import { CheckCircle } from '../ui/Controls'
import { useToast } from '../ui/Toast'
import { FileImage } from './FileImage'
import { RichText } from './RichText'
import { QUICK_REACTIONS } from '../../lib/emojis'
import { downloadAttachment } from '../../lib/files'
import { canHover } from '../../lib/hooks'
import { bigEmojiCount, callText, cn, formatBytes, formatDuration, formatTime, messagePreview, nameColor } from '../../lib/utils'

const STATUS = {
  sending: { icon: Clock, label: 'Yuborilmoqda' },
  failed: { icon: CircleAlert, label: 'Yuborilmadi' },
  sent: { icon: Check, label: 'Yuborildi' },
  read: { icon: CheckCheck, label: 'O‘qildi' },
}

/** Vaqt + "tahrirlangan" + o‘qildi belgisi */
function Meta({ m, mine, className }) {
  const status = mine && !m.type ? STATUS[m.status] : null
  return (
    <span className={cn('inline-flex items-center gap-1 text-[11px] leading-none whitespace-nowrap select-none', className)}>
      {m.edited && <span className="italic">tahrirlangan</span>}
      {formatTime(m.createdAt)}
      {status && <status.icon className={m.status === 'sending' ? 'size-3' : 'size-[15px]'} aria-label={status.label} />}
    </span>
  )
}

const metaWidth = (m, mine) => 38 + (mine && !m.type ? 19 : 0) + (m.edited ? 80 : 0)

function groupReactions(list = []) {
  const map = new Map()
  for (const r of list) {
    const g = map.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false }
    g.count += 1
    if (r.by === 'me') g.mine = true
    map.set(r.emoji, g)
  }
  return [...map.values()]
}

function MessageBubble({
  m,
  mine,
  isGroup,
  sender,
  isFirst,
  isLast,
  replyMsg,
  replyName,
  query,
  isMatch,
  flash,
  selecting,
  selected,
  onReply,
  onReact,
  onEdit,
  onDelete,
  onCopy,
  onStartSelect,
  onToggleSelect,
  onOpenImage,
  onJump,
  onCall,
  onRetry,
  deletable,
}) {
  const toast = useToast()
  const bubbleRef = useRef(null)
  const moreRef = useRef(null)
  const reactRef = useRef(null)
  const [menu, setMenu] = useState(null) // { point } | { anchor: ref, reactOnly? }

  const a = m.attachment
  const unsent = m.status === 'sending' || m.status === 'failed'
  const download = async () => {
    if (!(await downloadAttachment(a))) toast.error('Yuklab bo‘lmadi', 'Fayl topilmadi yoki internet aloqasi yo‘q')
  }
  const isCall = m.type === 'call'
  const big = !a && !m.replyTo && !isCall ? bigEmojiCount(m.text) : 0
  const reactions = groupReactions(m.reactions)
  const myReaction = m.reactions?.find((r) => r.by === 'me')?.emoji

  const metaOnAccent = mine && !big
  const metaColor = metaOnAccent ? 'text-on-accent/70' : 'text-muted'

  const items = [
    { label: 'Qayta yuborish', icon: RotateCw, onClick: () => onRetry(m.id), hidden: m.status !== 'failed' },
    { label: 'Javob berish', icon: Reply, onClick: () => onReply(m), hidden: unsent || isCall },
    { label: 'Nusxa olish', icon: Copy, onClick: () => onCopy(m), hidden: !m.text },
    { label: 'Tahrirlash', icon: Pencil, onClick: () => onEdit(m), hidden: !mine || !!m.type || !m.text || unsent },
    { label: 'Yuklab olish', icon: Download, onClick: download, hidden: !a },
    { label: 'Tanlash', icon: SquareCheck, onClick: () => onStartSelect(m.id) },
    { divider: true, hidden: !deletable },
    { label: 'O‘chirish', icon: Trash2, onClick: () => onDelete(m), danger: true, hidden: !deletable },
  ]

  const reactionHeader = !isCall && !unsent ? (
    <div className="mb-1 flex items-center gap-0.5 border-b border-line px-0.5 pb-1.5">
      {QUICK_REACTIONS.map((e) => (
        <button
          key={e}
          type="button"
          onClick={() => {
            setMenu(null)
            onReact(m.id, e)
          }}
          className={cn(
            'grid size-9 place-items-center rounded-full text-[21px] leading-none transition-transform duration-100 hover:scale-125 hover:bg-hover',
            myReaction === e && 'bg-accent/20',
          )}
        >
          {e}
        </button>
      ))}
    </div>
  ) : null

  const handleClick = () => {
    if (selecting) {
      onToggleSelect(m.id)
      return
    }
    if (!canHover()) setMenu((cur) => (cur ? null : { anchor: bubbleRef }))
  }

  // ------- Pufakcha ichidagi kontent -------
  let body
  if (isCall) {
    const c = m.call
    const missed = c.status !== 'answered'
    const DirIcon = c.direction === 'incoming' ? (missed ? PhoneMissed : PhoneIncoming) : PhoneOutgoing
    body = (
      <div className="flex min-w-[220px] items-center gap-3">
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', mine ? 'bg-on-accent/15' : missed ? 'bg-danger/15 text-danger' : 'bg-accent/15 text-link')}>
          {c.video ? <Video className="size-5" /> : <Phone className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="msg-text font-semibold">{callText(c)}</p>
          <p className={cn('mt-0.5 flex items-center gap-1 text-xs', metaColor)}>
            <DirIcon className={cn('size-3.5', missed && !mine && 'text-danger')} />
            {formatTime(m.createdAt)}
            {c.duration > 0 && ` · ${formatDuration(c.duration)}`}
          </p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            if (!selecting) onCall(c.video)
          }}
          className={cn('grid size-9 shrink-0 place-items-center rounded-full transition-colors', mine ? 'hover:bg-on-accent/15' : 'text-link hover:bg-accent/15')}
          aria-label="Qayta qo‘ng‘iroq qilish"
          title="Qayta qo‘ng‘iroq qilish"
        >
          {c.video ? <Video className="size-[18px]" /> : <Phone className="size-[18px]" />}
        </button>
      </div>
    )
  } else if (big) {
    body = (
      <div className="flex flex-col items-end gap-1">
        <span className={cn('leading-none', big === 1 ? 'text-6xl' : big === 2 ? 'text-5xl' : 'text-4xl')}>{m.text}</span>
        <Meta m={m} mine={mine} className="rounded-full bg-black/35 px-2 py-1 text-white" />
      </div>
    )
  } else {
    body = (
      <>
        {isGroup && !mine && isFirst && (
          <p className={cn('mb-0.5 text-[13px] font-bold', a?.kind === 'image' && 'px-2.5 pt-1.5')} style={{ color: nameColor(m.from) }}>
            {sender?.name ?? 'O‘chirilgan akkaunt'}
          </p>
        )}

        {replyMsg && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              if (!replyMsg.deleted && !selecting) onJump(replyMsg.id)
            }}
            className={cn(
              'mb-1.5 flex w-full min-w-[150px] flex-col rounded-lg border-l-[3px] px-2.5 py-1 text-left text-[13px] transition-colors',
              a?.kind === 'image' && 'mx-auto w-[calc(100%-8px)]',
              mine ? 'border-on-accent/60 bg-on-accent/10 hover:bg-on-accent/15' : 'border-accent bg-accent/10 hover:bg-accent/15',
            )}
          >
            <span className={cn('truncate font-semibold', !mine && 'text-link')}>{replyName}</span>
            <span className="line-clamp-1 opacity-80">{replyMsg.deleted ? 'O‘chirilgan xabar' : messagePreview(replyMsg)}</span>
          </button>
        )}

        {a?.kind === 'image' && (
          <div className="relative">
            <FileImage
              attachment={a}
              alt={m.text || 'Rasm'}
              onClick={(e) => {
                e.stopPropagation()
                if (selecting) onToggleSelect(m.id)
                else onOpenImage(m.id)
              }}
              className="block max-h-[340px] w-[300px] max-w-full cursor-zoom-in rounded-[16px] object-cover"
              style={{ aspectRatio: a.width && a.height ? `${a.width} / ${a.height}` : undefined }}
            />
            {!m.text && <Meta m={m} mine={mine} className="absolute right-2 bottom-2 rounded-full bg-black/45 px-2 py-1 text-white backdrop-blur-sm" />}
          </div>
        )}

        {a?.kind === 'file' && (
          <div className="flex min-w-[220px] items-center gap-3 py-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                if (!selecting) download()
              }}
              className={cn(
                'group/file grid size-11 shrink-0 place-items-center rounded-xl transition-colors',
                mine ? 'bg-on-accent/15 hover:bg-on-accent/25' : 'bg-accent/15 text-link hover:bg-accent/25',
              )}
              aria-label="Yuklab olish"
              title="Yuklab olish"
            >
              <FileText className="size-5 group-hover/file:hidden" />
              <Download className="hidden size-5 group-hover/file:block" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{a.name}</p>
              <p className={cn('text-xs', metaColor)}>
                {formatBytes(a.size)} · {(a.name.split('.').pop() || 'fayl').toUpperCase()}
              </p>
            </div>
          </div>
        )}

        {m.text && (
          <div className={cn('relative', a?.kind === 'image' && 'px-2.5 pt-1.5 pb-1')}>
            <span className="msg-text whitespace-pre-wrap [overflow-wrap:anywhere]">
              <RichText text={m.text} query={query} linkClassName={mine ? 'text-on-accent' : 'text-link'} />
            </span>
            <span className="inline-block h-3" style={{ width: metaWidth(m, mine) }} aria-hidden />
            <Meta m={m} mine={mine} className={cn('absolute', a?.kind === 'image' ? 'right-2.5 bottom-1' : 'right-0 -bottom-0.5', metaColor)} />
          </div>
        )}

        {a?.kind === 'file' && !m.text && (
          <div className="mt-0.5 flex justify-end">
            <Meta m={m} mine={mine} className={metaColor} />
          </div>
        )}
      </>
    )
  }

  return (
    <div
      data-mid={m.id}
      onClick={selecting ? () => onToggleSelect(m.id) : undefined}
      className={cn(
        'group/msg relative flex items-end gap-2 rounded-2xl px-2 transition-colors sm:px-3',
        isFirst ? 'mt-2.5' : 'mt-[3px]',
        flash && 'animate-flash',
        selecting && 'cursor-pointer py-0.5 hover:bg-accent/5',
        selected && 'bg-accent/10 hover:bg-accent/10',
      )}
    >
      {selecting && (
        <span className="self-center">
          <CheckCircle checked={selected} />
        </span>
      )}

      <div className={cn('flex min-w-0 flex-1 items-end gap-2', mine ? 'justify-end' : 'justify-start')}>
        {isGroup && !mine && (isLast ? <Avatar src={sender?.avatar} name={sender?.name} size={34} /> : <span className="w-[34px] shrink-0" />)}

        <div className={cn('relative flex max-w-[84%] min-w-0 flex-col sm:max-w-[72%] lg:max-w-[64%]', mine ? 'items-end' : 'items-start')}>
          {/* Hover asboblar paneli (faqat sichqoncha bilan) */}
          {!selecting && (
            <div
              className={cn(
                'absolute top-1/2 z-10 flex -translate-y-1/2 items-center gap-0.5 rounded-full border border-line bg-elevated p-0.5 shadow-lg transition-opacity duration-150 [@media(hover:none)]:hidden',
                mine ? 'right-full mr-2' : 'left-full ml-2',
                menu ? 'opacity-100' : 'opacity-0 group-hover/msg:opacity-100',
              )}
            >
              {!isCall && !unsent && <ToolBtn icon={Reply} label="Javob berish" onClick={() => onReply(m)} />}
              {!isCall && !unsent && <ToolBtn ref={reactRef} icon={SmilePlus} label="Reaksiya" onClick={() => setMenu({ anchor: reactRef, reactOnly: true })} />}
              <ToolBtn ref={moreRef} icon={EllipsisVertical} label="Xabar menyusi" onClick={() => setMenu({ anchor: moreRef })} />
            </div>
          )}

          <div
            ref={bubbleRef}
            onClick={(e) => {
              e.stopPropagation()
              handleClick()
            }}
            onContextMenu={(e) => {
              if (selecting) return
              e.preventDefault()
              setMenu({ point: { x: e.clientX, y: e.clientY } })
            }}
            className={cn(
              'relative max-w-full min-w-0 animate-msg-in transition-shadow',
              !big && 'rounded-[20px] shadow-sm',
              !big && (mine ? 'bg-accent text-on-accent shadow-accent/10' : 'bg-bubble-in text-fg'),
              !big && !mine && !isMatch && 'ring-1 ring-line/70',
              !big && mine && isLast && 'rounded-br-md',
              !big && mine && !isFirst && 'rounded-tr-md',
              !big && !mine && isLast && 'rounded-bl-md',
              !big && !mine && !isFirst && 'rounded-tl-md',
              !big && (a?.kind === 'image' ? 'p-1' : 'px-3.5 py-2'),
              isMatch && 'ring-2 ring-amber-400 ring-offset-2 ring-offset-chat',
            )}
          >
            {body}
          </div>

          {m.status === 'failed' && (
            <button type="button" onClick={() => onRetry(m.id)} className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-danger hover:underline">
              <CircleAlert className="size-3.5" /> Yuborilmadi. Qayta yuborish
            </button>
          )}

          {reactions.length > 0 && (
            <div className={cn('mt-1 flex flex-wrap gap-1', mine ? 'justify-end' : 'justify-start')}>
              {reactions.map((r) => (
                <button
                  key={r.emoji}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (!selecting) onReact(m.id, r.emoji)
                  }}
                  className={cn(
                    'flex h-[26px] animate-scale-in items-center gap-1 rounded-full border px-2 text-xs font-bold shadow-sm transition-transform hover:scale-105',
                    r.mine ? 'border-accent/60 bg-accent/20 text-link' : 'border-line bg-elevated text-fg',
                  )}
                >
                  <span className="text-[15px] leading-none">{r.emoji}</span>
                  {r.count > 1 && r.count}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <Menu
        open={!!menu}
        onClose={() => setMenu(null)}
        point={menu?.point}
        anchorRef={menu?.anchor}
        align={mine ? 'end' : 'start'}
        header={reactionHeader}
        items={menu?.reactOnly ? [] : items}
      />
    </div>
  )
}

const ToolBtn = forwardRef(function ToolBtn({ icon: Icon, label, onClick }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className="grid size-8 place-items-center rounded-full text-muted transition-colors hover:bg-hover hover:text-fg"
      aria-label={label}
      title={label}
    >
      <Icon className="size-4" />
    </button>
  )
})

export default memo(MessageBubble)
