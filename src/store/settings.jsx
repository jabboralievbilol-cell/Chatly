import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { load, save } from './storage'
import { ACCENTS, FONT_SIZES } from '../lib/theme'

export const DEFAULT_SETTINGS = {
  theme: 'dark', // 'dark' | 'light' | 'system'
  accent: 'ocean',
  wallpaper: 'dots',
  fontSize: 'md',
  premiumBadge: true, // ism yonidagi Premium nishoni
  profileCover: 'accent',
  enterToSend: true,
  notifications: {
    enabled: true,
    sound: true,
    preview: true,
    groups: true,
    desktop: false,
  },
}

function loadSettings() {
  const saved = load('settings', {})
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(saved?.notifications ?? {}) },
  }
}

const SettingsContext = createContext(null)

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(loadSettings)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const onChange = (e) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolvedTheme = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme

  // Mavzu, aksent va shrift o‘lchamini <html> ga qo‘llash
  useEffect(() => {
    const root = document.documentElement
    const isDark = resolvedTheme === 'dark'
    root.classList.toggle('dark', isDark)
    const a = ACCENTS[settings.accent] ?? ACCENTS.ocean
    root.style.setProperty('--c-accent', a.accent)
    root.style.setProperty('--c-accent-hover', a.hover)
    root.style.setProperty('--c-on-accent', a.on)
    root.style.setProperty('--c-link', isDark ? a.accent : a.link)
    root.style.setProperty('--chat-font', (FONT_SIZES[settings.fontSize] ?? FONT_SIZES.md).px)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#121519' : '#ffffff')
  }, [resolvedTheme, settings.accent, settings.fontSize])

  useEffect(() => {
    save('settings', settings)
  }, [settings])

  const updateSettings = useCallback((patch) => {
    setSettings((s) => ({
      ...s,
      ...patch,
      notifications: patch.notifications ? { ...s.notifications, ...patch.notifications } : s.notifications,
    }))
  }, [])

  const toggleTheme = useCallback(() => {
    setSettings((s) => {
      const current = s.theme === 'system' ? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : s.theme
      return { ...s, theme: current === 'dark' ? 'light' : 'dark' }
    })
  }, [])

  const value = useMemo(
    () => ({ settings, resolvedTheme, updateSettings, toggleTheme, resetSettings: () => setSettings(DEFAULT_SETTINGS) }),
    [settings, resolvedTheme, updateSettings, toggleTheme],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export const useSettings = () => useContext(SettingsContext)
