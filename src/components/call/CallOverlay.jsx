import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff, Volume2, VolumeX } from 'lucide-react'
import Avatar from '../ui/Avatar'
import { useChat } from '../../store/chat'
import { useCall } from '../../store/call'
import { useSettings } from '../../store/settings'
import { resolveAvatar } from '../../lib/avatar'
import { sounds } from '../../lib/sound'
import { cn, formatDuration } from '../../lib/utils'

function ControlButton({ icon: Icon, label, onClick, active, tone, large, disabled }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={cn(
          'grid place-items-center rounded-full transition-all duration-150 active:scale-90 disabled:opacity-50',
          large ? 'size-[68px]' : 'size-14',
          tone === 'danger' && 'bg-danger text-white shadow-xl shadow-red-500/40 hover:bg-red-600',
          tone === 'accept' && 'bg-emerald-500 text-white shadow-xl shadow-emerald-500/40 hover:bg-emerald-600',
          !tone && (active ? 'bg-white text-slate-900' : 'bg-white/15 text-white backdrop-blur hover:bg-white/25'),
        )}
      >
        <Icon className={large ? 'size-7' : 'size-6'} />
      </button>
      <span className="text-xs font-medium text-white/75">{label}</span>
    </div>
  )
}

function StreamVideo({ stream, className, mirror }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream
  }, [stream])
  // Ovoz alohida <audio> orqali chiqadi, video doim ovozsiz
  return <video ref={ref} autoPlay playsInline muted className={cn(className, mirror && '-scale-x-100')} />
}

/** Qo‘ng‘iroq oynasi: kiruvchi, chiquvchi va suhbat holatlari */
export default function CallOverlay() {
  const { contactsById } = useChat()
  const { call, streams, acceptCall, endCall, toggleMuted, toggleVideo } = useCall()
  const { settings } = useSettings()
  const [now, setNow] = useState(() => Date.now())
  const [speaker, setSpeaker] = useState(true)
  const audioRef = useRef(null)

  const phase = call?.phase
  const callId = call?.id
  const peer = contactsById[call?.peerId]
  const title = peer?.name ?? (call?.outgoing ? 'Qo‘ng‘iroq' : 'Noma’lum')
  const incoming = phase === 'incoming'
  const connected = phase === 'connected'
  const over = phase === 'ended'
  const sound = settings.notifications.sound
  const desktop = settings.notifications.desktop

  useEffect(() => setSpeaker(true), [callId])

  // Suhbatdosh ovozi
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    if (el.srcObject !== streams.remote) el.srcObject = streams.remote
    if (streams.remote) el.play().catch(() => {})
  }, [streams.remote, phase])

  // Chaqiruv ovozi
  const ringing = phase === 'ringing' || incoming
  useEffect(() => {
    if (!ringing || !sound) return
    sounds.ring()
    const i = setInterval(sounds.ring, incoming ? 1800 : 2800)
    return () => clearInterval(i)
  }, [ringing, incoming, sound])

  // Oyna fonda bo‘lsa — tizim xabarnomasi
  useEffect(() => {
    if (!incoming || !desktop || !document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return
    let n
    try {
      n = new Notification(`${title} qo‘ng‘iroq qilmoqda`, { body: 'Javob berish uchun bosing', tag: `call-${callId}`, requireInteraction: true })
      n.onclick = () => window.focus()
    } catch {
      return
    }
    return () => n.close()
  }, [incoming, desktop, callId, title])

  useEffect(() => {
    if (!connected) return
    setNow(Date.now())
    const i = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(i)
  }, [connected])

  if (!call) return null

  const bg = resolveAvatar(peer?.avatar)
  const showPeerVideo = connected && call.peerVideo
  const statusText = over
    ? call.note
    : connected
      ? call.unstable
        ? 'Aloqa zaif, qayta ulanmoqda…'
        : formatDuration(Math.max(0, Math.round((now - call.connectedAt) / 1000)))
      : incoming
        ? call.wantsVideo
          ? 'Kiruvchi video qo‘ng‘iroq'
          : 'Kiruvchi qo‘ng‘iroq'
        : phase === 'connecting'
          ? 'Ulanmoqda…'
          : phase === 'ringing'
            ? 'Jiringlamoqda…'
            : 'Tayyorlanmoqda…'

  return createPortal(
    <div role="dialog" aria-label={`${title} — qo‘ng‘iroq`} className="fixed inset-0 z-[90] flex animate-fade-in flex-col overflow-hidden bg-slate-950 text-white">
      <audio ref={audioRef} autoPlay muted={!speaker} />

      {/* Fon: suhbatdosh videosi yoki xiralashtirilgan avatari */}
      {showPeerVideo ? (
        <StreamVideo stream={streams.remote} className="absolute inset-0 size-full bg-black object-contain" />
      ) : bg.kind === 'img' ? (
        <img src={bg.src} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-3xl" />
      ) : (
        <div className="absolute inset-0 opacity-60 blur-2xl" style={{ background: bg.colors ? `linear-gradient(135deg, ${bg.colors[0]}, ${bg.colors[1]})` : undefined }} />
      )}
      <div className={cn('pointer-events-none absolute inset-0 bg-linear-to-b', showPeerVideo ? 'from-black/50 via-transparent to-black/60' : 'from-black/40 via-black/30 to-black/80')} />

      {showPeerVideo ? (
        <div className="relative flex-1 px-6 pt-6">
          <h2 className="truncate pr-36 text-lg font-bold drop-shadow sm:pr-48">{title}</h2>
          <p className="text-sm font-semibold text-emerald-300 tabular-nums drop-shadow">{statusText}</p>
        </div>
      ) : (
        <div className="relative flex flex-1 flex-col items-center justify-center px-6 pt-10 text-center">
          <div className="relative mb-8">
            {ringing && (
              <>
                <span className="absolute inset-0 animate-ring rounded-full bg-white/25" />
                <span className="absolute inset-0 animate-ring rounded-full bg-white/20 [animation-delay:0.7s]" />
              </>
            )}
            <div className="relative rounded-full ring-4 ring-white/20">
              <Avatar src={peer?.avatar} name={title} size={136} />
            </div>
          </div>
          <h2 className="max-w-full truncate text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
          <p role="status" className={cn('mt-2 text-base tabular-nums', connected && !call.unstable ? 'font-semibold text-emerald-300' : 'text-white/75')}>
            {statusText}
          </p>
        </div>
      )}

      {/* O‘z kamerangiz */}
      {call.video && !over && streams.local?.getVideoTracks().length > 0 && (
        <div className="absolute top-5 right-5 h-44 w-32 animate-scale-in overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl sm:h-52 sm:w-40">
          <StreamVideo stream={streams.local} mirror className="size-full object-cover" />
        </div>
      )}

      {!over && (
        <div className="relative flex shrink-0 items-start justify-center gap-5 px-6 pt-4 pb-[calc(40px+env(safe-area-inset-bottom))] sm:gap-8">
          {incoming ? (
            <>
              <ControlButton icon={PhoneOff} label="Rad etish" tone="danger" large onClick={endCall} />
              <span className="w-10" />
              <ControlButton icon={call.wantsVideo ? Video : Phone} label="Javob berish" tone="accept" large onClick={acceptCall} disabled={call.accepting} />
            </>
          ) : (
            <>
              <ControlButton icon={call.muted ? MicOff : Mic} label={call.muted ? 'Ovozsiz' : 'Mikrofon'} active={call.muted} onClick={toggleMuted} disabled={phase === 'preparing'} />
              <ControlButton icon={call.video ? Video : VideoOff} label={call.video ? 'Kamera' : 'Kamera o‘chiq'} active={!call.video} onClick={toggleVideo} disabled={phase === 'preparing'} />
              <ControlButton icon={speaker ? Volume2 : VolumeX} label="Karnay" active={!speaker} onClick={() => setSpeaker((s) => !s)} />
              <ControlButton icon={PhoneOff} label="Tugatish" tone="danger" large onClick={endCall} />
            </>
          )}
        </div>
      )}
    </div>,
    document.body,
  )
}
