import { useRef, useState } from 'react'
import { ImagePlus, LoaderCircle, Palette, Trash2, Upload } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import Avatar from '../ui/Avatar'
import { useToast } from '../ui/Toast'
import { GROUP_GRADIENTS, GROUP_ICONS, gradientAvatar, groupIconOf } from '../../lib/avatar'
import { readImageFile } from '../../lib/image'
import { cn } from '../../lib/utils'

/**
 * Avatar tanlash oynasi: rasm yuklash yoki rang + ikonka (guruhlar uchun).
 * Faqat ochiq bo‘lganda render qilinadi (har ochilishda holat yangilanadi).
 */
export default function AvatarPicker({ onClose, value, onSave, name = '?', allowGradient = false, allowRemove = false, title = 'Avatarni tanlash' }) {
  const toast = useToast()
  const fileRef = useRef(null)
  const initialTab = value?.startsWith('data:') ? 'upload' : allowGradient ? 'gradient' : 'upload'
  const [tab, setTab] = useState(initialTab)
  const [selected, setSelected] = useState(value || '')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [grad, setGrad] = useState(() => (value?.startsWith('gradient:') ? Number(value.split(':')[1]) || 0 : 0))
  const [icon, setIcon] = useState(() => groupIconOf(value?.startsWith('gradient:') ? value : '').id)

  const tabs = [
    allowGradient && { id: 'gradient', label: 'Rang va ikonka', icon: Palette },
    { id: 'upload', label: 'Yuklash', icon: Upload },
  ].filter(Boolean)

  const handleFile = async (file) => {
    if (!file) return
    setBusy(true)
    try {
      const { src } = await readImageFile(file, { max: 320, square: true, quality: 0.85 })
      setSelected(src)
    } catch (err) {
      toast.error('Rasm yuklanmadi', err.message)
    } finally {
      setBusy(false)
    }
  }

  const pickGradient = (g, i) => {
    setGrad(g)
    setIcon(i)
    setSelected(gradientAvatar(g, i))
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      size="lg"
      footer={
        <>
          {allowRemove && value && (
            <Button
              variant="danger-soft"
              icon={Trash2}
              onClick={() => {
                onSave('')
                onClose()
              }}
            >
              <span className="hidden sm:inline">Olib tashlash</span>
            </Button>
          )}
          <Button variant="secondary" block onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            block
            disabled={!selected}
            onClick={() => {
              onSave(selected)
              onClose()
            }}
          >
            Saqlash
          </Button>
        </>
      }
    >
      <div className="mb-5 flex items-center gap-4 rounded-2xl bg-surface p-4">
        <Avatar src={selected} name={name} size={76} />
        <div className="min-w-0">
          <p className="font-semibold">Ko‘rinish</p>
          <p className="text-sm text-muted">Tanlangan rasm shunday ko‘rinadi</p>
        </div>
      </div>

      {tabs.length > 1 && (
        <div className="mb-4 flex gap-1 rounded-2xl border border-line bg-surface p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-[13px] font-semibold transition-all',
                tab === t.id ? 'bg-accent text-on-accent shadow-sm' : 'text-muted hover:bg-hover hover:text-fg',
              )}
            >
              <t.icon className="size-4" />
              <span className="truncate">{t.label}</span>
            </button>
          ))}
        </div>
      )}

      {tab === 'upload' && (
        <div className="animate-fade-in">
          <label
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              handleFile(e.dataTransfer.files?.[0])
            }}
            className={cn(
              'flex h-52 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed text-center transition-colors',
              dragging ? 'border-accent bg-accent/10' : 'border-line hover:border-accent hover:bg-accent/5',
            )}
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-accent/12 text-link">
              {busy ? <LoaderCircle className="size-7 animate-spin" /> : <ImagePlus className="size-7" />}
            </span>
            <span className="font-semibold">Rasm tanlang yoki shu yerga tashlang</span>
            <span className="text-xs text-muted">PNG, JPG, WEBP — kvadrat shaklga kesiladi</span>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        </div>
      )}

      {tab === 'gradient' && (
        <div className="animate-fade-in space-y-5">
          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-muted">Rang</p>
            <div className="grid grid-cols-8 gap-2.5">
              {GROUP_GRADIENTS.map((g, i) => (
                <button
                  key={g.join()}
                  type="button"
                  onClick={() => pickGradient(i, icon)}
                  className={cn(
                    'aspect-square rounded-full ring-offset-2 ring-offset-elevated transition-transform hover:scale-110',
                    grad === i && selected.startsWith('gradient:') && 'ring-[3px] ring-accent',
                  )}
                  style={{ background: `linear-gradient(135deg, ${g[0]}, ${g[1]})` }}
                  aria-label={`Rang ${i + 1}`}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2.5 text-[13px] font-semibold text-muted">Ikonka</p>
            <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10">
              {GROUP_ICONS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => pickGradient(grad, g.id)}
                  className={cn(
                    'grid aspect-square place-items-center rounded-xl text-muted transition-all hover:bg-hover hover:text-fg',
                    icon === g.id && selected.startsWith('gradient:') && 'bg-accent/15 text-link ring-2 ring-accent',
                  )}
                  aria-label={g.label}
                  title={g.label}
                >
                  <g.icon className="size-6" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
