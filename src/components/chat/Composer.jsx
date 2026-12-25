import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { Check, FileText, LoaderCircle, Paperclip, Pencil, Reply, SendHorizontal, Smile, X } from 'lucide-react'
import EmojiPicker from './EmojiPicker'
import { IconButton } from '../ui/Button'
import { useToast } from '../ui/Toast'
import { useChat } from '../../store/chat'
import { useSettings } from '../../store/settings'
import { prepareAttachment } from '../../lib/image'
import { canHover } from '../../lib/hooks'
import { cn, formatBytes, messagePreview } from '../../lib/utils'

/**
 * Xabar yozish paneli: matn, emoji, fayl/rasm biriktirish, javob berish va tahrirlash.
 * Enter — yuborish, Shift+Enter — yangi qator (sozlamalardan o‘zgartirish mumkin).
 */
const Composer = forwardRef(function Composer({ chat, disabled, replyTo, replyName, onCancelReply, editing, onCancelEdit, onSend }, ref) {
  const { setDraft, sendTyping, addRecentEmoji, recentEmojis } = useChat()
  const { settings } = useSettings()
  const toast = useToast()

  const [text, setText] = useState(chat.draft ?? '')
  const [attachment, setAttachment] = useState(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const taRef = useRef(null)
  const fileRef = useRef(null)
  const emojiBtnRef = useRef(null)
  const textRef = useRef(text)
  textRef.current = text
  const editingRef = useRef(editing)
  editingRef.current = editing

  // Chatdan chiqilganda qoralamani saqlash
  useEffect(() => {
    const chatId = chat.id
    return () => setDraft(chatId, editingRef.current ? '' : textRef.current.trim() ? textRef.current : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.id])

  // Kompyuterda avtomatik fokus
  useEffect(() => {
    if (canHover()) taRef.current?.focus()
  }, [chat.id])

  // Tahrirlash rejimi
  useEffect(() => {
    if (editing) {
      setText(editing.text)
      setAttachment(null)
      requestAnimationFrame(() => {
        const ta = taRef.current
        if (!ta) return
        ta.focus()
        ta.setSelectionRange(ta.value.length, ta.value.length)
      })
    }
  }, [editing])

  useEffect(() => {
    if (replyTo) taRef.current?.focus()
  }, [replyTo])

  // Matn maydonini avtomatik kattalashtirish
  useLayoutEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 168)}px`
  }, [text])

  const addFiles = useCallback(
    async (files) => {
      const file = files?.[0]
      if (!file || editingRef.current) return
      setBusy(true)
      try {
        setAttachment(await prepareAttachment(file))
        taRef.current?.focus()
      } catch (err) {
        toast.error('Fayl qo‘shilmadi', err.message)
      } finally {
        setBusy(false)
      }
    },
    [toast],
  )

  useImperativeHandle(ref, () => ({ addFiles, focus: () => taRef.current?.focus() }), [addFiles])

  const trimmed = text.trim()
  const canSend = !disabled && !busy && (editing ? !!trimmed && trimmed !== editing.text : !!trimmed || !!attachment)

  const submit = () => {
    if (!canSend) return
    onSend({ text: trimmed, attachment })
    setText('')
    setAttachment(null)
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      const send = settings.enterToSend ? !e.shiftKey && !e.ctrlKey : e.ctrlKey || e.metaKey
      if (send) {
        e.preventDefault()
        submit()
      }
    }
    if (e.key === 'Escape') {
      if (emojiOpen) setEmojiOpen(false)
      else if (editing) {
        onCancelEdit()
        setText('')
      } else if (replyTo) onCancelReply()
    }
  }

  const insertEmoji = (emoji) => {
    const ta = taRef.current
    const start = ta?.selectionStart ?? text.length
    const end = ta?.selectionEnd ?? text.length
    setText(text.slice(0, start) + emoji + text.slice(end))
    addRecentEmoji(emoji)
    requestAnimationFrame(() => {
      if (!ta) return
      const pos = start + emoji.length
      if (canHover()) ta.focus()
      ta.setSelectionRange(pos, pos)
    })
  }

  const closeEmoji = useCallback(() => setEmojiOpen(false), [])

  return (
    <div className="relative shrink-0 border-t border-line bg-panel/90 px-2 pt-2 pb-[calc(8px+env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-4 sm:pt-3 sm:pb-3">
      {emojiOpen && <EmojiPicker onSelect={insertEmoji} onClose={closeEmoji} recent={recentEmojis} ignoreRef={emojiBtnRef} />}

      <div className="mx-auto max-w-3xl">
        {(replyTo || editing) && (
          <div className="mb-2 flex animate-slide-up items-center gap-3 rounded-2xl bg-surface px-3 py-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/15 text-link">
              {editing ? <Pencil className="size-4" /> : <Reply className="size-4" />}
            </span>
            <div className="min-w-0 flex-1 border-l-2 border-accent pl-2.5">
              <p className="truncate text-[13px] font-bold text-link">{editing ? 'Xabarni tahrirlash' : `Javob: ${replyName}`}</p>
              <p className="truncate text-[13px] text-muted">{messagePreview(editing ?? replyTo)}</p>
            </div>
            <IconButton
              icon={X}
              size="sm"
              label="Bekor qilish"
              onClick={() => {
                if (editing) {
                  onCancelEdit()
                  setText('')
                } else onCancelReply()
              }}
            />
          </div>
        )}

        {attachment && (
          <div className="mb-2 flex animate-slide-up items-center gap-3 rounded-2xl bg-surface p-2 pr-3">
            {attachment.kind === 'image' ? (
              <img src={attachment.src} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent/15 text-link">
                <FileText className="size-6" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{attachment.kind === 'image' ? 'Rasm' : attachment.name}</p>
              <p className="truncate text-xs text-muted">
                {attachment.kind === 'image' ? `${attachment.width}×${attachment.height} · izoh qo‘shishingiz mumkin` : formatBytes(attachment.size)}
              </p>
            </div>
            <IconButton icon={X} size="sm" label="Olib tashlash" onClick={() => setAttachment(null)} />
          </div>
        )}

        <div className="flex items-end gap-1.5 sm:gap-2">
          <IconButton
            icon={busy ? LoaderCircle : Paperclip}
            label="Fayl yoki rasm biriktirish"
            onClick={() => fileRef.current?.click()}
            disabled={disabled || !!editing || busy}
            className={cn('mb-[3px]', busy && '[&>svg]:animate-spin')}
          />
          <div
            className={cn(
              'flex min-h-[46px] min-w-0 flex-1 items-end rounded-[23px] border border-line bg-surface py-[11px] pr-2 pl-4 transition-[border-color,box-shadow]',
              'focus-within:border-accent/60 focus-within:ring-4 focus-within:ring-accent/10',
            )}
          >
            <textarea
              ref={taRef}
              rows={1}
              value={text}
              disabled={disabled}
              maxLength={4096}
              onChange={(e) => {
                setText(e.target.value)
                if (!editing) sendTyping(chat.id, !!e.target.value.trim())
              }}
              onKeyDown={onKeyDown}
              onPaste={(e) => {
                const files = e.clipboardData?.files
                if (files?.length) {
                  e.preventDefault()
                  addFiles(files)
                }
              }}
              placeholder={disabled ? 'Bu chatga yozib bo‘lmaydi' : attachment ? 'Izoh qo‘shing...' : 'Xabar yozing...'}
              className="msg-text max-h-[168px] min-w-0 flex-1 resize-none bg-transparent text-fg outline-none disabled:cursor-not-allowed"
            />
            <button
              ref={emojiBtnRef}
              type="button"
              onClick={() => setEmojiOpen((o) => !o)}
              disabled={disabled}
              className={cn('-my-1 ml-2 grid size-8 shrink-0 place-items-center rounded-full transition-colors', emojiOpen ? 'text-link' : 'text-muted hover:text-fg')}
              aria-label="Emoji"
              title="Emoji"
            >
              <Smile className="size-[22px]" />
            </button>
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={!canSend}
            className={cn(
              'grid size-[46px] shrink-0 place-items-center rounded-full bg-accent text-on-accent shadow-lg shadow-accent/30 transition-all duration-150 hover:bg-accent-hover active:scale-90',
              'disabled:bg-surface disabled:text-subtle disabled:shadow-none',
            )}
            aria-label={editing ? 'Saqlash' : 'Yuborish'}
            title={editing ? 'Saqlash' : settings.enterToSend ? 'Yuborish (Enter)' : 'Yuborish (Ctrl+Enter)'}
          >
            {editing ? <Check className="size-[22px]" /> : <SendHorizontal className="size-[21px]" />}
          </button>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files)
          e.target.value = ''
        }}
      />
    </div>
  )
})

export default Composer
