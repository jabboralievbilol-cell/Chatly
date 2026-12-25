import { MessageCircle, Phone, Settings, Users, UsersRound } from 'lucide-react'

export const NAV_ITEMS = [
  { to: '/chats', label: 'Chatlar', short: 'Chatlar', icon: MessageCircle, badge: 'unread' },
  { to: '/contacts', label: 'Kontaktlar', short: 'Kontaktlar', icon: Users },
  { to: '/groups', label: 'Guruhlar', short: 'Guruhlar', icon: UsersRound },
  { to: '/calls', label: 'Qo‘ng‘iroqlar', short: 'Qo‘ng‘iroq', icon: Phone },
  { to: '/settings', label: 'Sozlamalar', short: 'Sozlama', icon: Settings },
]
