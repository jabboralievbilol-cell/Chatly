// Rasm/fayllarni yuborishdan oldin brauzerda tayyorlash

export const MAX_FILE_SIZE = 20 * 1024 * 1024 // Storage bucket chegarasi bilan bir xil (supabase/schema.sql)

/** Rasmni kichraytirib canvas’ga chizadi */
function drawImage(file, { max, square = false }) {
  return new Promise((resolve, reject) => {
    if (!file?.type.startsWith('image/')) {
      reject(new Error('Faqat rasm fayllarini tanlash mumkin'))
      return
    }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      let sw = img.naturalWidth
      let sh = img.naturalHeight
      let sx = 0
      let sy = 0
      if (square) {
        const s = Math.min(sw, sh)
        sx = (sw - s) / 2
        sy = (sh - s) / 2
        sw = sh = s
      }
      const scale = Math.min(1, max / Math.max(sw, sh))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(sw * scale))
      canvas.height = Math.max(1, Math.round(sh * scale))
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Rasmni o‘qib bo‘lmadi'))
    }
    img.src = url
  })
}

/** Avatar uchun: kichik JPEG data URL */
export async function readImageFile(file, { max = 320, square = false, quality = 0.85 } = {}) {
  const canvas = await drawImage(file, { max, square })
  return { src: canvas.toDataURL('image/jpeg', quality), width: canvas.width, height: canvas.height }
}

const checkSize = (blob) => {
  if (blob.size > MAX_FILE_SIZE) throw new Error('Fayl hajmi 20 MB dan oshmasligi kerak')
  if (!blob.size) throw new Error('Fayl bo‘sh')
}

/**
 * Chatga yuboriladigan fayl: rasmlar 1600px gacha kichraytiriladi (GIF animatsiyasi buzilmasligi uchun o‘z holicha),
 * qolgan fayllar o‘zgarmaydi. `src` — oldindan ko‘rish uchun mahalliy manzil.
 */
export async function prepareAttachment(file) {
  if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
    const canvas = await drawImage(file, { max: 1600 })
    const keep = file.type === 'image/gif'
    const blob = keep ? file : await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
    if (!blob) throw new Error('Rasmni o‘qib bo‘lmadi')
    const name = keep ? file.name : `${(file.name || 'rasm').replace(/\.[^.]*$/, '')}.jpg`
    checkSize(blob)
    return { kind: 'image', file: blob, src: URL.createObjectURL(blob), name, size: blob.size, mime: blob.type, width: canvas.width, height: canvas.height }
  }
  checkSize(file)
  return { kind: 'file', file, src: URL.createObjectURL(file), name: file.name, size: file.size, mime: file.type }
}
