// Web Audio API orqali kichik bildirishnoma ovozlari (audio fayl kerak emas)

let ctx = null

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

function tone(freqs, duration = 0.12, volume = 0.07, type = 'sine') {
  const a = audio()
  if (!a) return
  let t = a.currentTime + 0.01
  for (const f of freqs) {
    const osc = a.createOscillator()
    const gain = a.createGain()
    osc.type = type
    osc.frequency.value = f
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(gain).connect(a.destination)
    osc.start(t)
    osc.stop(t + duration + 0.03)
    t += duration * 0.85
  }
}

export const sounds = {
  message: () => tone([784, 1175], 0.11, 0.07),
  sent: () => tone([620], 0.05, 0.035),
  ring: () => tone([440, 480, 440, 480], 0.22, 0.045),
  connect: () => tone([523, 784], 0.1, 0.06),
  end: () => tone([494, 370], 0.16, 0.06),
}
