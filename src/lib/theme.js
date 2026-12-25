// Aksent ranglar, chat fonlari va shrift o‘lchamlari

export const ACCENTS = {
  ocean: { label: 'Okean', accent: '#3fb0d0', hover: '#2a9cbd', on: '#04212b', link: '#1b88a8' },
  violet: { label: 'Binafsha', accent: '#8b5cf6', hover: '#7c3aed', on: '#ffffff', link: '#7c3aed' },
  blue: { label: 'Ko‘k', accent: '#3b82f6', hover: '#2563eb', on: '#ffffff', link: '#2563eb' },
  emerald: { label: 'Zumrad', accent: '#10b981', hover: '#0ea371', on: '#03241a', link: '#047857' },
  rose: { label: 'Atirgul', accent: '#f43f5e', hover: '#e11d48', on: '#ffffff', link: '#e11d48' },
  amber: { label: 'Qahrabo', accent: '#f59e0b', hover: '#e08e0b', on: '#2b1a02', link: '#b45309' },
  // Premium ranglar (hamma uchun ochiq)
  gold: { label: 'Oltin', accent: '#d4a72c', hover: '#bd9322', on: '#241a02', link: '#8a6a10', premium: true },
  orchid: { label: 'Orxideya', accent: '#d65be8', hover: '#c443d8', on: '#2b0432', link: '#a21caf', premium: true },
  coral: { label: 'Marjon', accent: '#fb7a53', hover: '#f0653b', on: '#2e0f05', link: '#c2410c', premium: true },
  lime: { label: 'Laym', accent: '#84cc16', hover: '#74b512', on: '#14210a', link: '#4d7c0f', premium: true },
  silver: { label: 'Kumush', accent: '#94a3b8', hover: '#8090a6', on: '#0f172a', link: '#475569', premium: true },
  indigo: { label: 'Nil', accent: '#7c83f7', hover: '#6a70ee', on: '#0b0d33', link: '#4f46e5', premium: true },
}

export const WALLPAPERS = [
  { id: 'none', label: 'Oddiy', className: '' },
  { id: 'dots', label: 'Nuqtalar', className: 'wall-dots' },
  { id: 'grid', label: 'Katak', className: 'wall-grid' },
  { id: 'aurora', label: 'Aurora', className: 'wall-aurora' },
  { id: 'lines', label: 'Chiziqlar', className: 'wall-lines', premium: true },
  { id: 'rings', label: 'Halqalar', className: 'wall-rings', premium: true },
  { id: 'sunset', label: 'Shafaq', className: 'wall-sunset', premium: true },
  { id: 'stars', label: 'Yulduzlar', className: 'wall-stars', premium: true },
]

/** Profil sahifasidagi muqova ranglari */
export const PROFILE_COVERS = [
  { id: 'accent', label: 'Asosiy rang', background: 'linear-gradient(135deg, var(--c-accent), color-mix(in oklab, var(--c-accent) 60%, #7c6cf6), #7c6cf6)' },
  { id: 'night', label: 'Tun', background: 'linear-gradient(135deg, #1e293b, #334155 45%, #0f766e)' },
  { id: 'sunset', label: 'Shafaq', background: 'linear-gradient(135deg, #f97316, #e11d48 55%, #7e22ce)' },
  { id: 'sea', label: 'Dengiz', background: 'linear-gradient(135deg, #0ea5e9, #0284c7 45%, #1e3a8a)' },
  { id: 'forest', label: 'O‘rmon', background: 'linear-gradient(135deg, #84cc16, #059669 50%, #064e3b)' },
  { id: 'lavender', label: 'Lavanda', background: 'linear-gradient(135deg, #c4b5fd, #8b5cf6 50%, #4c1d95)' },
  { id: 'gold', label: 'Oltin', background: 'linear-gradient(135deg, #fde68a, #d4a72c 45%, #78540f)' },
  { id: 'graphite', label: 'Grafit', background: 'linear-gradient(135deg, #52525b, #27272a 55%, #09090b)' },
]

export const coverBackground = (id) => (PROFILE_COVERS.find((c) => c.id === id) ?? PROFILE_COVERS[0]).background

export const FONT_SIZES = {
  sm: { label: 'Kichik', px: '13.5px' },
  md: { label: 'O‘rta', px: '14.5px' },
  lg: { label: 'Katta', px: '16px' },
}

export const wallpaperClass = (id) => WALLPAPERS.find((w) => w.id === id)?.className ?? ''
