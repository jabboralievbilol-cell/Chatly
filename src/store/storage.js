// localStorage bilan ishlash uchun xavfsiz yordamchilar (barcha kalitlar "chatly:" bilan boshlanadi)

const PREFIX = 'chatly:'

export function load(key, fallback = null, storage = localStorage) {
  try {
    const raw = storage.getItem(PREFIX + key)
    return raw == null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

/** @returns {boolean} saqlandimi (xotira to‘lgan bo‘lsa false) */
export function save(key, value, storage = localStorage) {
  try {
    storage.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch (err) {
    console.warn('[Chatly] Saqlab bo‘lmadi:', err)
    return false
  }
}

export function remove(key, storage = localStorage) {
  try {
    storage.removeItem(PREFIX + key)
  } catch {
    /* e’tiborsiz */
  }
}
