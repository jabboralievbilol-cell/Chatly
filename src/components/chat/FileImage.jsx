import { ImageOff } from 'lucide-react'
import { useFileUrl } from '../../lib/files'
import { cn } from '../../lib/utils'

/** Chatdagi rasm: havolasi kelguncha joyi ushlab turiladi */
export function FileImage({ attachment, alt = '', className, style, onClick, loading }) {
  const { url, failed } = useFileUrl(attachment)
  if (url) return <img src={url} alt={alt} draggable={false} loading={loading} onClick={onClick} className={className} style={style} />
  return (
    <span className={cn(className, 'grid min-h-24 place-items-center bg-black/10')} style={style} onClick={failed ? undefined : onClick}>
      {failed ? <ImageOff className="size-7 opacity-50" aria-label="Rasm yuklanmadi" /> : <span className="size-full animate-pulse bg-black/10" />}
    </span>
  )
}
