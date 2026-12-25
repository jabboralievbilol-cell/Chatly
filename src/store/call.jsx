import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useChat } from './chat'
import { useSettings } from './settings'
import { dbError } from './auth'
import { isCallOver } from './model'
import { useToast } from '../components/ui/Toast'
import { canSend, rpcOnExit, supabase } from '../lib/supabase'
import { sounds } from '../lib/sound'

/*
 * Haqiqiy audio/video qo‘ng‘iroq (WebRTC) — ikki kishi o‘rtasida.
 *
 *  1. Chaqiruvchi chatly_start_call() bilan yozuv yaratadi → ikkinchi tomonda jiringlaydi (Realtime).
 *  2. Javob berilgach ikkala brauzer yopiq "chatly:call:<id>" kanalida ulanish ma’lumotlarini almashadi.
 *  3. Ovoz va video brauzerdan brauzerga to‘g‘ridan-to‘g‘ri, shifrlangan holda ketadi.
 *
 * Ba’zi tarmoqlarda (masalan, mobil internet) to‘g‘ridan-to‘g‘ri ulanib bo‘lmaydi — unda TURN server kerak:
 * .env.local ga VITE_TURN_URL, VITE_TURN_USERNAME, VITE_TURN_CREDENTIAL yoziladi.
 */

const env = import.meta.env
const ICE_SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
if (env.VITE_TURN_URL) ICE_SERVERS.push({ urls: env.VITE_TURN_URL.split(',').map((u) => u.trim()), username: env.VITE_TURN_USERNAME, credential: env.VITE_TURN_CREDENTIAL })

const RING_LIMIT = 45_000
const CONNECT_LIMIT = 30_000

const ENDINGS = {
  declined: 'Qo‘ng‘iroq rad etildi',
  busy: 'Suhbatdosh band',
  missed: 'Javob bo‘lmadi',
  cancelled: 'Qo‘ng‘iroq bekor qilindi',
  ended: 'Qo‘ng‘iroq tugadi',
  failed: 'Ulanib bo‘lmadi',
  lost: 'Aloqa uzildi',
}

const CAMERA = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
const MIC = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }

function mediaError(err, what) {
  if (!navigator.mediaDevices) return 'Qo‘ng‘iroq uchun sayt https yoki localhost orqali ochilgan bo‘lishi kerak'
  if (err?.name === 'NotAllowedError') return `${what}ga ruxsat berilmagan. Brauzer manzil qatoridagi belgidan ruxsat bering.`
  if (err?.name === 'NotFoundError') return `${what} topilmadi`
  if (err?.name === 'NotReadableError') return `${what} boshqa dasturda band`
  return `${what}ni ishga tushirib bo‘lmadi`
}

const CallContext = createContext(null)
export const useCall = () => useContext(CallContext)

export function CallProvider({ children }) {
  const { me, onCallEvent } = useChat()
  const { settings } = useSettings()
  const toast = useToast()
  const meId = me.id

  // phase: preparing | ringing (chiquvchi) | incoming | connecting | connected | ended
  const [call, setCall] = useState(null)
  const [streams, setStreams] = useState({ local: null, remote: null })
  const callRef = useRef(null)
  const session = useRef(null) // { pc, channel, local, remote, pendingIce, timers }
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const patch = useCallback((p) => {
    callRef.current = callRef.current && { ...callRef.current, ...p }
    setCall(callRef.current)
  }, [])

  const playSound = (name) => settingsRef.current.notifications.sound && sounds[name]()

  // ---------- Yakunlash ----------
  const closeSession = useCallback(() => {
    const s = session.current
    session.current = null
    if (!s) return
    Object.values(s.timers).forEach((t) => {
      clearTimeout(t)
      clearInterval(t)
    })
    if (s.pc) {
      s.pc.onicecandidate = s.pc.ontrack = s.pc.onconnectionstatechange = null
      s.pc.close()
    }
    s.local?.getTracks().forEach((t) => t.stop())
    // "bye" xabari ketib ulgurishi uchun kanal biroz keyin yopiladi
    if (s.channel) setTimeout(() => supabase.removeChannel(s.channel), 800)
    setStreams({ local: null, remote: null })
  }, [])

  const finish = useCallback(
    (reason) => {
      const c = callRef.current
      if (!c || c.phase === 'ended') return
      closeSession()
      if (c.phase === 'preparing' || !reason) {
        callRef.current = null
        setCall(null)
        return
      }
      if (c.phase !== 'incoming') playSound('end')
      patch({ phase: 'ended', note: ENDINGS[reason] ?? ENDINGS.ended })
      setTimeout(() => {
        if (callRef.current?.key !== c.key) return
        callRef.current = null
        setCall(null)
      }, 1600)
    },
    [closeSession, patch],
  )

  const setStatus = async (id, status) => {
    const { data, error } = await supabase.rpc('chatly_set_call_status', { p_call: id, p_status: status })
    if (error) console.warn('[Chatly] Qo‘ng‘iroq holati yozilmadi:', error)
    return data === true
  }

  const signal = (kind, payload = {}) => {
    const ch = session.current?.channel
    if (canSend(ch)) ch.send({ type: 'broadcast', event: 'signal', payload: { kind, ...payload } })
  }

  // ---------- Mikrofon va kamera ----------
  const getMedia = async (video) => {
    if (!navigator.mediaDevices) throw new Error(mediaError())
    if (video) {
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: MIC, video: CAMERA })
      } catch {
        // Kamera bo‘lmasa — faqat ovoz bilan davom etamiz
      }
    }
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: MIC })
    } catch (err) {
      throw new Error(mediaError(err, 'Mikrofon'))
    }
  }

  // ---------- WebRTC ulanishi ----------
  const createPeer = (outgoing) => {
    const s = session.current
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    s.pc = pc
    s.remote = new MediaStream()
    setStreams({ local: s.local, remote: s.remote })

    if (outgoing) {
      // Video yo‘li boshidanoq ochiladi — kamera qo‘ng‘iroq o‘rtasida ham qayta kelishuvsiz yoqiladi
      pc.addTransceiver(s.local.getAudioTracks()[0], { direction: 'sendrecv', streams: [s.local] })
      pc.addTransceiver(s.local.getVideoTracks()[0] ?? 'video', { direction: 'sendrecv', streams: [s.local] })
    }
    pc.onicecandidate = (e) => e.candidate && signal('ice', { candidate: e.candidate.toJSON() })
    pc.ontrack = (e) => {
      s.remote.addTrack(e.track)
      setStreams({ local: s.local, remote: new MediaStream(s.remote.getTracks()) })
    }
    pc.onconnectionstatechange = () => {
      if (session.current !== s) return
      const state = pc.connectionState
      clearTimeout(s.timers.lost)
      if (state === 'connected') {
        clearTimeout(s.timers.connect)
        if (callRef.current.phase !== 'connected') {
          playSound('connect')
          patch({ phase: 'connected', connectedAt: Date.now() })
        }
        patch({ unstable: false })
        signal('media', { video: callRef.current.video })
      } else if (state === 'disconnected' || state === 'failed') {
        patch({ unstable: callRef.current.phase === 'connected' })
        if (state === 'failed' && outgoing && !s.restarted) {
          s.restarted = true
          makeOffer(true)
        }
        s.timers.lost = setTimeout(() => {
          setStatus(callRef.current.id, 'ended')
          finish(callRef.current.connectedAt ? 'lost' : 'failed')
        }, 12_000)
      }
    }
    return pc
  }

  const makeOffer = async (iceRestart = false) => {
    const s = session.current
    if (!s?.pc) return
    try {
      await s.pc.setLocalDescription(await s.pc.createOffer({ iceRestart }))
      signal('offer', { sdp: s.pc.localDescription.sdp, video: callRef.current.video })
    } catch (err) {
      console.warn('[Chatly] Taklif yuborilmadi:', err)
    }
  }

  const flushIce = async (s) => {
    for (const c of s.pendingIce.splice(0)) await s.pc.addIceCandidate(c).catch(() => {})
  }

  const onSignal = async ({ kind, sdp, candidate, video }) => {
    const s = session.current
    if (!s) return
    try {
      if (kind === 'ready' && s.outgoing) {
        // Ikkinchi tomon kanalga ulandi. Taklif yo‘lda yo‘qolgan bo‘lsa, u "ready"ni takrorlaydi
        if (callRef.current.phase === 'ringing') patch({ phase: 'connecting' })
        clearTimeout(s.timers.ring)
        s.timers.connect ??= setTimeout(giveUp, CONNECT_LIMIT)
        patch({ peerVideo: !!video })
        if (!s.offered) {
          s.offered = true
          await makeOffer()
        } else if (s.pc.signalingState === 'have-local-offer') signal('offer', { sdp: s.pc.localDescription.sdp, video: callRef.current.video })
      } else if (kind === 'offer' && !s.outgoing) {
        clearInterval(s.timers.ready)
        if (s.pc.remoteDescription?.sdp === sdp) return
        await s.pc.setRemoteDescription({ type: 'offer', sdp })
        for (const t of s.pc.getTransceivers()) {
          t.direction = 'sendrecv'
          const track = s.local.getTracks().find((x) => x.kind === t.receiver.track.kind)
          if (track && t.sender.track !== track) await t.sender.replaceTrack(track)
        }
        await s.pc.setLocalDescription(await s.pc.createAnswer())
        signal('answer', { sdp: s.pc.localDescription.sdp, video: callRef.current.video })
        patch({ peerVideo: !!video })
        await flushIce(s)
      } else if (kind === 'answer' && s.outgoing) {
        if (s.pc.signalingState !== 'have-local-offer') return
        await s.pc.setRemoteDescription({ type: 'answer', sdp })
        patch({ peerVideo: !!video })
        await flushIce(s)
      } else if (kind === 'ice') {
        if (s.pc?.remoteDescription) await s.pc.addIceCandidate(candidate).catch(() => {})
        else s.pendingIce.push(candidate)
      } else if (kind === 'media') {
        patch({ peerVideo: !!video })
      } else if (kind === 'bye') {
        const { id } = callRef.current
        finish('ended')
        setStatus(id, 'ended')
      }
    } catch (err) {
      console.warn('[Chatly] Signal bajarilmadi:', kind, err)
    }
  }
  const onSignalRef = useRef(onSignal)
  onSignalRef.current = onSignal

  const giveUp = () => {
    const c = callRef.current
    if (!c || c.phase === 'connected' || c.phase === 'ended') return
    setStatus(c.id, 'ended')
    finish('failed')
  }

  const openChannel = (id) =>
    new Promise((resolve, reject) => {
      const s = session.current
      s.channel = supabase.channel(`chatly:call:${id}`, { config: { private: true, broadcast: { self: false } } })
      s.channel
        .on('broadcast', { event: 'signal' }, ({ payload }) => onSignalRef.current(payload))
        .subscribe((state) => {
          if (state === 'SUBSCRIBED') resolve()
          else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') reject(new Error('Qo‘ng‘iroq kanaliga ulanib bo‘lmadi'))
        })
    })

  const begin = (fields) => {
    const key = Symbol('call')
    callRef.current = { key, video: false, peerVideo: false, muted: false, connectedAt: null, unstable: false, ...fields }
    setCall(callRef.current)
    return key
  }
  const isCurrent = (key) => callRef.current?.key === key && callRef.current.phase !== 'ended'

  // ---------- Chiquvchi ----------
  const startCall = useCallback(async (chatId, video = false) => {
    if (!chatId) return
    if (callRef.current && callRef.current.phase !== 'ended') {
      toast.info('Siz hozir qo‘ng‘iroqdasiz')
      return
    }
    const key = begin({ chatId, outgoing: true, phase: 'preparing', video })
    let local
    try {
      local = await getMedia(video)
    } catch (err) {
      if (isCurrent(key)) finish()
      toast.error('Qo‘ng‘iroq boshlanmadi', err.message)
      return
    }
    if (!isCurrent(key)) return local.getTracks().forEach((t) => t.stop())
    session.current = { outgoing: true, local, pendingIce: [], timers: {} }
    if (video && !local.getVideoTracks().length) {
      patch({ video: false })
      toast.info('Kamera ishlamadi', 'Qo‘ng‘iroq faqat ovoz bilan davom etadi')
    }
    setStreams({ local, remote: null })

    const { data: row, error } = await supabase.rpc('chatly_start_call', { p_chat: chatId, p_video: video })
    if (error) {
      if (isCurrent(key)) finish()
      toast.error('Qo‘ng‘iroq boshlanmadi', dbError(error))
      return
    }
    if (!isCurrent(key)) {
      setStatus(row.id, 'cancelled')
      return
    }
    patch({ id: row.id, peerId: row.callee_id, phase: 'ringing' })
    createPeer(true)
    session.current.timers.ring = setTimeout(() => {
      if (!isCurrent(key) || callRef.current.phase !== 'ringing') return
      setStatus(row.id, 'missed')
      finish('missed')
    }, RING_LIMIT)
    try {
      await openChannel(row.id)
    } catch (err) {
      if (!isCurrent(key)) return
      setStatus(row.id, 'cancelled')
      finish('failed')
      toast.error('Qo‘ng‘iroq boshlanmadi', err.message)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---------- Kiruvchi ----------
  const acceptCall = useCallback(async () => {
    const c = callRef.current
    if (c?.phase !== 'incoming' || c.accepting) return
    patch({ accepting: true })
    let local
    try {
      local = await getMedia(c.wantsVideo)
    } catch (err) {
      if (isCurrent(c.key)) patch({ accepting: false })
      toast.error('Javob berib bo‘lmadi', err.message)
      return
    }
    const stop = () => local.getTracks().forEach((t) => t.stop())
    if (!isCurrent(c.key)) return stop()
    if (!(await setStatus(c.id, 'accepted'))) {
      stop()
      if (isCurrent(c.key)) finish('ended')
      return
    }
    if (!isCurrent(c.key)) {
      stop()
      setStatus(c.id, 'ended')
      return
    }
    session.current = { outgoing: false, local, pendingIce: [], timers: {} }
    patch({ phase: 'connecting', video: local.getVideoTracks().length > 0 })
    createPeer(false)
    session.current.timers.connect = setTimeout(giveUp, CONNECT_LIMIT)
    try {
      await openChannel(c.id)
    } catch (err) {
      if (!isCurrent(c.key)) return
      setStatus(c.id, 'ended')
      finish('failed')
      toast.error('Ulanib bo‘lmadi', err.message)
      return
    }
    if (!isCurrent(c.key)) return
    const ready = () => signal('ready', { video: callRef.current.video })
    ready()
    session.current.timers.ready = setInterval(ready, 1200)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const endCall = useCallback(async () => {
    const c = callRef.current
    if (!c || c.phase === 'ended') return
    if (c.phase === 'incoming') {
      finish()
      setStatus(c.id, 'declined')
    } else if (c.phase === 'preparing') {
      finish()
    } else {
      signal('bye')
      finish('ended')
      // Aynan shu lahzada javob berilgan bo‘lsa "cancelled" o‘tmaydi — unda qo‘ng‘iroqni tugatamiz
      if (c.phase !== 'ringing' || !(await setStatus(c.id, 'cancelled'))) setStatus(c.id, 'ended')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finish])

  // ---------- Server hodisalari ----------
  const onEvent = (row) => {
    const c = callRef.current
    const active = c && c.phase !== 'ended'
    if (row.status === 'ringing' && row.callee_id === meId) {
      if (active) {
        if (c.id !== row.id) setStatus(row.id, 'busy')
        return
      }
      const key = begin({ id: row.id, chatId: row.chat_id, peerId: row.caller_id, outgoing: false, phase: 'incoming', wantsVideo: row.video })
      setTimeout(() => isCurrent(key) && callRef.current.phase === 'incoming' && finish('missed'), RING_LIMIT + 10_000)
      return
    }
    if (!active || c.id !== row.id) return
    if (isCallOver(row)) finish(row.status)
    // Boshqa oynada javob berildi
    else if (row.status === 'accepted' && c.phase === 'incoming' && !c.accepting) finish()
    // Javob berildi — endi ulanishni kutamiz
    else if (row.status === 'accepted' && c.phase === 'ringing') {
      const { timers } = session.current
      clearTimeout(timers.ring)
      patch({ phase: 'connecting' })
      timers.connect ??= setTimeout(giveUp, CONNECT_LIMIT)
    }
  }
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent
  useEffect(() => onCallEvent((row) => onEventRef.current(row)), [onCallEvent])

  // Oyna yopilsa suhbatdosh kutib qolmasin
  useEffect(() => {
    const bye = () => {
      const c = callRef.current
      if (!c?.id || c.phase === 'ended' || c.phase === 'incoming') return
      rpcOnExit('chatly_set_call_status', { p_call: c.id, p_status: c.phase === 'ringing' ? 'cancelled' : 'ended' })
      signal('bye')
      finish('ended')
    }
    window.addEventListener('pagehide', bye)
    return () => {
      window.removeEventListener('pagehide', bye)
      closeSession()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeSession])

  // ---------- Boshqaruv ----------
  const toggleMuted = useCallback(() => {
    const muted = !callRef.current?.muted
    session.current?.local.getAudioTracks().forEach((t) => (t.enabled = !muted))
    patch({ muted })
  }, [patch])

  const toggleVideo = useCallback(async () => {
    const s = session.current
    if (!s || s.switching) return
    s.switching = true
    const sender = s.pc?.getTransceivers().find((t) => t.receiver.track.kind === 'video')?.sender
    try {
      if (callRef.current.video) {
        await sender?.replaceTrack(null)
        s.local.getVideoTracks().forEach((t) => {
          t.stop()
          s.local.removeTrack(t)
        })
        patch({ video: false })
      } else {
        const [track] = (await navigator.mediaDevices.getUserMedia({ video: CAMERA })).getVideoTracks()
        if (session.current !== s) return track.stop()
        s.local.addTrack(track)
        await sender?.replaceTrack(track)
        patch({ video: true })
      }
      setStreams((x) => ({ ...x, local: new MediaStream(s.local.getTracks()) }))
      signal('media', { video: callRef.current.video })
    } catch (err) {
      toast.error('Kamera yoqilmadi', mediaError(err, 'Kamera'))
    } finally {
      s.switching = false
    }
  }, [patch, toast])

  const value = useMemo(() => ({ call, streams, startCall, acceptCall, endCall, toggleMuted, toggleVideo }), [call, streams, startCall, acceptCall, endCall, toggleMuted, toggleVideo])
  return <CallContext.Provider value={value}>{children}</CallContext.Provider>
}
