// ---- Sound, all synthesised --------------------------------------------------
let ac, out, hush = false, noise
function wake() {
  if (ac) { ac.resume?.(); return }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = hush ? 0 : .5
    const squash = ac.createDynamicsCompressor(); out.connect(squash).connect(ac.destination)
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  } catch { ac = null }
}
function tone(f, len, vol, type = 'sine', to = f, wait = 0) {
  if (!ac) return
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain(); o.type = type
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + len)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len)
}
function hiss(f, len, vol, q = 1, to = f, type = 'bandpass', wait = 0) {
  if (!ac) return
  const t = ac.currentTime + wait, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.Q.value = q
  b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len)
  s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5, len + .05)
}
const METAL = new Set([2, 7, 8, 12, 16]), SOFT = new Set([4, 9, 14, 17, 3])
function knock(k, v) {
  if (METAL.has(k)) for (const m of [1, 2.76, 5.4, 8.9]) tone((k === 2 ? 330 : 520) * m * rnd(1.04, .96), .5 / m ** .4, v * .28 / m ** .5)
  else if (SOFT.has(k)) hiss(320, .13, v * .9, .8, 120, 'lowpass')
  else { tone(rnd(420, 320), .07, v * .4, 'triangle', 160); hiss(1500, .05, v * .3) }
}
const smash = v => { hiss(3500, .35, v * .8, .6, 6500, 'highpass'); for (let i = 0; i < 9; i++) tone(rnd(5200, 1800), rnd(.22, .06), v * .16, 'sine', rnd(4000, 1700), rnd(.2)) }
const thump = v => { tone(150, .2, v, 'sine', 42); hiss(700, .09, v * .6, .7, 200, 'lowpass') }
