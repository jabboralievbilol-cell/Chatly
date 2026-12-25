import { Navigate, useParams } from 'react-router-dom'
import { MessageSquarePlus, UsersRound } from 'lucide-react'
import ChatList from '../components/chat/ChatList'
import ChatWindow from '../components/chat/ChatWindow'
import { DetailBackdrop, SplitView } from '../components/layout/SplitView'
import { useLayout } from '../components/layout/AppLayout'
import { LogoMark } from '../components/ui/Logo'
import { Button } from '../components/ui/Button'
import { useChat } from '../store/chat'
import { firstName } from '../lib/utils'

function Welcome() {
  const { me, contacts, chats, totalUnread } = useChat()
  const { openModal } = useLayout()
  const stats = [
    { label: 'Kontaktlar', value: contacts.length },
    { label: 'Guruhlar', value: chats.filter((c) => c.type === 'group').length },
    { label: 'O‘qilmagan', value: totalUnread },
  ]
  return (
    <DetailBackdrop>
      <div className="m-6 w-full max-w-md animate-scale-in rounded-[32px] border border-line bg-panel/85 p-8 text-center shadow-2xl shadow-black/10 backdrop-blur-xl">
        <div className="mx-auto mb-5 w-fit animate-float">
          <LogoMark size={76} />
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight">Xush kelibsiz, {firstName(me.name)}!</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
          Suhbatni boshlash uchun chap tomondan chatni tanlang yoki yangi suhbat yarating.
        </p>
        <div className="mt-6 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl bg-surface px-2 py-3">
              <p className="text-xl font-extrabold text-link">{s.value}</p>
              <p className="text-xs font-medium text-muted">{s.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Button icon={MessageSquarePlus} block onClick={() => openModal('newChat')}>
            Yangi chat
          </Button>
          <Button variant="secondary" icon={UsersRound} block onClick={() => openModal('createGroup')}>
            Guruh yaratish
          </Button>
        </div>
      </div>
    </DetailBackdrop>
  )
}

export default function ChatsPage() {
  const { chatId } = useParams()
  const { chats } = useChat()
  const chat = chatId ? chats.find((c) => c.id === chatId) : null

  if (chatId && !chat) return <Navigate to="/chats" replace />

  return <SplitView showDetail={!!chat} list={<ChatList activeId={chatId} />} detail={chat ? <ChatWindow key={chat.id} chat={chat} /> : <Welcome />} />
}
