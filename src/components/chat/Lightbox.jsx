import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react'
import { FileImage } from './FileImage'
import { downloadAttachment } from '../../lib/files'
import { formatCallTime } from '../../lib/utils'

/** Rasmlarni to‘liq ekranda ko‘rish (← → tugmalari bilan almashtirish) */
export default function Lightbox({ images, index, onIndex, onClose, senderName }) {
  const m = images[index]

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
      if (e.key === 'ArrowRight' && index < images.length - 1) onIndex(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, images.length, onClose, onIndex])

  if (!m) return null

  const navBtn = 'absolute top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20'

  return createPortal(
    <div className="fixed inset-0 z-[80] flex animate-fade-in flex-col bg-black/90 backdrop-blur-sm">
      <div className="flex shrink-0 items-center gap-3 p-3 text-white sm:p-4">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{senderName(m)}</p>
          <p className="text-xs text-white/60">
            {formatCallTime(m.createdAt)} · {index + 1}/{images.length}
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadAttachment(m.attachment)}
          className="grid size-10 place-items-center rounded-full transition-colors hover:bg-white/10"
          aria-label="Yuklab olish"
          title="Yuklab olish"
        >
          <Download className="size-5" />
        </button>
        <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full transition-colors hover:bg-white/10" aria-label="Yopish" title="Yopish">
          <X className="size-6" />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4" onClick={onClose}>
        <FileImage
          key={m.id}
          attachment={m.attachment}
          alt={m.text || 'Rasm'}
          onClick={(e) => e.stopPropagation()}
          className="max-h-full max-w-full animate-scale-in rounded-2xl object-contain shadow-2xl"
        />
        {index > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onIndex(index - 1)
            }}
            className={`${navBtn} left-3 sm:left-6`}
            aria-label="Oldingi"
          >
            <ChevronLeft className="size-6" />
          </button>
        )}
        {index < images.length - 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onIndex(index + 1)
            }}
            className={`${navBtn} right-3 sm:right-6`}
            aria-label="Keyingi"
          >
            <ChevronRight className="size-6" />
          </button>
        )}
      </div>
      {m.text && <p className="shrink-0 px-6 pb-6 text-center text-sm text-white/85">{m.text}</p>}
    </div>,
    document.body,
  )
}
