// Chatdagi rasm va fayllar — Supabase Storage (yopiq "chatly-files" bucket’i).
// Havolalar vaqtinchalik (imzolangan) bo‘ladi va faqat chat a’zolariga beriladi.
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { downloadUrl, uuid } from './utils'

const BUCKET = 'chatly-files'
const URL_TTL = 60 * 60 // soniya

const cache = new Map() // path → { url, until }
let waiting = new Map() // path → [resolve]

/** Bir vaqtda so‘ralgan rasmlar bitta so‘rovga yig‘iladi */
function flush() {
  const batch = waiting
  waiting = new Map()
  const paths = [...batch.keys()]
  supabase.storage
    .from(BUCKET)
    .createSignedUrls(paths, URL_TTL)
    .then(({ data }) => {
      const urls = new Map((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]))
      for (const [path, resolvers] of batch) {
        const url = urls.get(path) ?? null
        if (url) cache.set(path, { url, until: Date.now() + (URL_TTL - 300) * 1000 })
        resolvers.forEach((r) => r(url))
      }
    })
    .catch(() => batch.forEach((resolvers) => resolvers.forEach((r) => r(null))))
}

const cached = (path) => {
  const hit = cache.get(path)
  return hit && hit.until > Date.now() ? hit.url : null
}

function signedUrl(path) {
  const hit = cached(path)
  if (hit) return Promise.resolve(hit)
  return new Promise((resolve) => {
    if (!waiting.size) setTimeout(flush, 15)
    waiting.set(path, [...(waiting.get(path) ?? []), resolve])
  })
}

/**
 * Rasm manzili. Hozirgina yuborilgan rasmda mahalliy nusxa (attachment.src) ishlatiladi.
 * @returns {{ url: string|null, failed: boolean }}
 */
export function useFileUrl(attachment) {
  const local = attachment?.src ?? null
  const path = attachment?.path ?? null
  const [state, setState] = useState(() => ({ path, url: path ? cached(path) : null, failed: false }))

  useEffect(() => {
    if (local || !path) return
    let alive = true
    signedUrl(path).then((url) => alive && setState({ path, url, failed: !url }))
    return () => {
      alive = false
    }
  }, [local, path])

  if (local) return { url: local, failed: false }
  return state.path === path ? state : { url: null, failed: false }
}

/** Faylni chat papkasiga yuklaydi va xabarga yoziladigan tavsifini qaytaradi */
export async function uploadAttachment(chatId, userId, a) {
  const ext = (a.name?.match(/\.([a-z0-9]{1,8})$/i)?.[1] ?? 'bin').toLowerCase()
  const path = `${chatId}/${userId}/${uuid()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, a.file, { contentType: a.mime || 'application/octet-stream', cacheControl: '31536000' })
  if (error) throw error
  const out = { kind: a.kind, path, name: (a.name || 'fayl').slice(-160), size: a.size, mime: (a.mime || '').slice(0, 100) }
  if (a.width) Object.assign(out, { width: a.width, height: a.height })
  return out
}

export function removeFiles(paths) {
  if (paths.length) supabase.storage.from(BUCKET).remove(paths).catch(() => {})
}

/** Faylni asl nomi bilan yuklab olish */
export async function downloadAttachment(a) {
  if (a.src) {
    downloadUrl(a.src, a.name)
    return true
  }
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.path, 60, { download: a.name || true })
  if (error || !data?.signedUrl) return false
  downloadUrl(data.signedUrl, a.name)
  return true
}
