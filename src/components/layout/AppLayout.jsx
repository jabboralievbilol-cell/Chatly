import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import NavRail from './NavRail'
import BottomNav from './BottomNav'
import CallOverlay from '../call/CallOverlay'
import NewChatModal from '../modals/NewChatModal'
import CreateGroupModal from '../modals/CreateGroupModal'
import AddContactModal from '../modals/AddContactModal'
import QuickCallModal from '../modals/QuickCallModal'
import { cn } from '../../lib/utils'

const LayoutContext = createContext(null)

/** Global modallarni istalgan joydan ochish: openModal('newChat' | 'createGroup' | 'contact' | 'quickCall', props) */
export const useLayout = () => useContext(LayoutContext)

export default function AppLayout() {
  const [modal, setModal] = useState(null)
  const openModal = useCallback((type, props = {}) => setModal({ type, props }), [])
  const closeModal = useCallback(() => setModal(null), [])
  const value = useMemo(() => ({ openModal, closeModal }), [openModal, closeModal])

  const { pathname } = useLocation()
  // Telefonda chat/kontakt/guruh tafsiloti ochiq bo‘lsa pastki menyu yashiriladi
  const inDetail = /^\/(chats|contacts|groups)\/[^/]+/.test(pathname)

  return (
    <LayoutContext.Provider value={value}>
      <div className="flex h-dvh overflow-hidden bg-app">
        <NavRail />
        <main className={cn('flex min-w-0 flex-1 overflow-hidden', !inDetail && 'pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0')}>
          <Outlet />
        </main>
        {!inDetail && <BottomNav />}
      </div>

      <CallOverlay />
      {modal?.type === 'newChat' && <NewChatModal onClose={closeModal} />}
      {modal?.type === 'createGroup' && <CreateGroupModal onClose={closeModal} {...modal.props} />}
      {modal?.type === 'contact' && <AddContactModal onClose={closeModal} />}
      {modal?.type === 'quickCall' && <QuickCallModal onClose={closeModal} />}
    </LayoutContext.Provider>
  )
}
