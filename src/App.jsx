import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { SettingsProvider } from './store/settings'
import { AuthProvider, useAuth } from './store/auth'
import { ChatProvider } from './store/chat'
import { CallProvider } from './store/call'
import { ToastProvider } from './components/ui/Toast'
import { ConfirmProvider } from './components/ui/Confirm'
import { SetupRequired, Splash } from './components/ui/Splash'
import { isSupabaseConfigured } from './lib/supabase'
import AppLayout from './components/layout/AppLayout'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import ChatsPage from './pages/ChatsPage'
import ContactsPage from './pages/ContactsPage'
import GroupsPage from './pages/GroupsPage'
import CallsPage from './pages/CallsPage'
import ProfilePage from './pages/ProfilePage'
import SettingsPage from './pages/SettingsPage'

/** Faqat tizimga kirgan foydalanuvchilar uchun */
function RequireAuth() {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <Splash />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return (
    <ChatProvider key={user.id} user={user}>
      <CallProvider>
        <AppLayout />
      </CallProvider>
    </ChatProvider>
  )
}

/** Login/Register — tizimga kirgan bo‘lsa chatlarga yo‘naltiriladi */
function GuestOnly() {
  const { user, ready, initialized } = useAuth()
  const location = useLocation()
  if (!initialized) return <Splash />
  // Kirish tugmasi bosilgach profil yuklanguncha forma ko‘rinib turadi
  if (user && ready) return <Navigate to={location.state?.from && location.state.from !== '/login' ? location.state.from : '/chats'} replace />
  return <Outlet />
}

export default function App() {
  if (!isSupabaseConfigured) return <SetupRequired />
  return (
    <SettingsProvider>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <HashRouter>
              <Routes>
                <Route element={<GuestOnly />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>
                <Route element={<RequireAuth />}>
                  <Route path="/chats/:chatId?" element={<ChatsPage />} />
                  <Route path="/contacts/:contactId?" element={<ContactsPage />} />
                  <Route path="/groups/:groupId?" element={<GroupsPage />} />
                  <Route path="/calls" element={<CallsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/chats" replace />} />
              </Routes>
            </HashRouter>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </SettingsProvider>
  )
}
