// ---- Voices and recorded sounds ----------------------------------------------
// Recorded clips travel in one file: name -> { b: base64 MP3, t: caption }. Without it the
// synthesised sounds stay, so the game never waits for them.
const clips = {}, WHO = ['max', 'mia'], talk = [{ free: 0, last: 0 }, { free: 0, last: 0 }], used = {}
let clipRaw = null, soundsReady = null, lineUp = [], quietAt = 0, rowNo = Math.random() * 4 | 0, capT = 0, flying = [null, null], warned = [0, 0], humming
fetch('assets/sounds.txt').then(r => r.ok ? r.json() : null).then(j => { clipRaw = j; if (ac) unpack() }).catch(() => {})
function unpack() {
  if (soundsReady || !clipRaw || !ac) return soundsReady
  return soundsReady = Promise.all(Object.entries(clipRaw).map(async ([k, c]) => {
    const raw = atob(c.b), a = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i)
    try {
      const buf = await ac.decodeAudioData(a.buffer), d = buf.getChannelData(0), step = buf.sampleRate / 30 | 0, env = []
      // How loud each thirtieth of a second is, so a mouth can follow it.
      for (let i = 0; i < d.length; i += step) { let e = 0; for (let n = i; n < Math.min(d.length, i + step); n += 4) e += d[n] * d[n]; env.push(Math.sqrt(e * 4 / step)) }
      const top = Math.max(...env, .01); clips[k] = { buf, env: env.map(e => e / top), t: c.t }
    } catch {}
  }))
}
{ const start = wake; wake = () => { start(); unpack(); hum() } }
// Starting sound can hold the page up for half a second, so do it behind the menu. It stays
// silent until the first click or key, as browsers require.
setTimeout(() => wake(), 300)
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => ac?.resume?.(), { once: true, capture: true })
function hum() { if (humming || !clips.room) return; humming = ac.createBufferSource(); const g = ac.createGain(); g.gain.value = .12; humming.buffer = clips.room.buf; humming.loop = true; humming.connect(g).connect(out); humming.start(ac.currentTime) }
/** Play a clip, from a spot in the room if one is given. False when it is not loaded. */
function clip(k, vol = 1, at3 = null, speed = 1) {
  const c = clips[k]; if (!ac || !c) return null
  const s = ac.createBufferSource(), g = ac.createGain(), pan = ac.createStereoPanner(); s.buffer = c.buf; s.playbackRate.value = speed; g.gain.value = vol; s.connect(g).connect(pan).connect(out)
  if (at3) { const dx = at3[0] - who(0, 'x'), dz = at3[1] - who(0, 'z'), l = Math.hypot(dx, dz); pan.pan.value = l < .3 ? 0 : lim((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / l, -1, 1) * .65 }
  s.start(ac.currentTime); return s
}
const oneOf = (stem, n) => stem + (1 + Math.random() * n | 0), spot = (x, z) => x === undefined ? null : [x, z]
let hitAt = null
{ // Recorded hits and smashes in place of the synthesised ones, once they are loaded.
  const k0 = knock, s0 = smash, t0 = thump
  knock = (k, v) => { const n = METAL.has(k) ? oneOf('clang', 2) : SOFT.has(k) ? 'soft1' : 'knock1'; if (!clip(n, Math.min(1, v * 1.1), hitAt, rnd(1.12, .9))) k0(k, v) }
  smash = v => { if (!clip(oneOf('smash', 3), v, hitAt, rnd(1.12, .92))) s0(v) }
  thump = v => { if (!clip(v >= 1 ? 'fall' : oneOf('thud', 2), v, hitAt, rnd(1.1, .92))) t0(v) }
}
const seat = n => n === me ? 0 : 1   // clip folk (0 Max, 1 Mia) to the seat they fight from
/** Person `n` (0 Max, 1 Mia) shouts a line of this sort. `rank` says what may cut them off. */
function yell(n, sort, rank = 1, exact) {
  if (!ac || (mode !== 'fight')) return 0
  const now = ac.currentTime, v = talk[n]; if (now < v.free && rank <= v.rank) return 0
  const stem = `${WHO[n]}_${sort}_`, all = Object.keys(clips).filter(k => k.startsWith(stem)); if (!all.length) return 0
  let pick = exact === undefined ? all[Math.random() * all.length | 0] : stem + exact; if (exact === undefined && all.length > 1) while (pick === used[stem]) pick = all[Math.random() * all.length | 0]
  used[stem] = pick; const c = clips[pick]; if (!c) return 0
  try { v.src?.stop(now) } catch {}
  const p = seat(n), far = p ? lim(1.2 - Math.hypot(who(1, 'x') - who(0, 'x'), who(1, 'z') - who(0, 'z')) / 12, .5, 1) : .8
  v.src = clip(pick, 1.5 * far, p ? [who(1, 'x'), who(1, 'z')] : null); v.at = now; v.rank = rank; v.env = c.env; v.free = now + c.buf.duration; quietAt = Math.max(quietAt, v.free)
  if (c.t) { $('said').replaceChildren(Object.assign(document.createElement('b'), { textContent: p ? LOOKS[n].name : 'You' }), ' ' + c.t); $('said').hidden = false; capT = Math.max(1.4, c.buf.duration + .5) }
  return c.buf.duration
}
const BREAKS = { mug: 'broke_mug', plate: 'broke_plate', vase: 'broke_vase', 'wine bottle': 'broke_bottle', bottle: 'broke_bottle' }
const chance = p => Math.random() < p
heard = (what, w, a, b, x, y, z) => {
  hitAt = spot(x, z); if (!ac) return
  const now = ac.currentTime, them = n => n === 0 ? me : 1 - me   // seat to person
  if (what === 1) { clip(oneOf('whoosh', 2), .7, hitAt); flying[w] = now; if (chance(.55)) yell(them(w), 'throw') }
  if (what === 2) { flying[1 - w] = null; if (b === 2 || a > 4 || chance(.4)) yell(them(w), b === 2 ? 'head' : 'hurt', 3); else return; if (chance(.3)) lineUp.push([now + .7, them(1 - w), 'hit', 1])
    const h = who(w, 'health'); if (h > 0 && h < 30 && !warned[w]) { warned[w] = 1; lineUp.push([now + 1.3, them(w), 'low', 2]) } }
  if (what === 3 && BREAKS[NAMES[a]] && chance(.5)) { const by = (flying[0] ?? -1) > (flying[1] ?? -1) ? 0 : 1; lineUp.push([now + .45, them(1 - by), BREAKS[NAMES[a]], 2]) }
  if (what === 7) { flying[1 - w] = null; if (chance(.6)) yell(them(w), 'blocked') }
  if (what === 11) { flying[1 - w] = null; yell(them(w), 'caught', 2) }
  if (what === 8) { lineUp = [[now + 1.5, them(1 - w), 'won', 9]]; yell(them(w), 'ko', 9) }
}
const mouths = [0, 0]
function chatter(dt) {
  capT -= dt; if (capT <= 0) $('said').hidden = true
  if (!ac) return
  const now = ac.currentTime
  if (mode === 'fight') {
    hum()
    if (time < .1 && !chatter.begun) { chatter.begun = 1; warned = [0, 0]; flying = [null, null]; quietAt = now + 2; lineUp = [[now + .5, 1 - me, 'start', 2], [now + 2.6, me, 'start', 2]] } else if (time > .2) chatter.begun = 0
    for (const p of [0, 1]) if (flying[p] !== null && now - flying[p] > 1.1) { flying[p] = null; if (!phase() && chance(.4)) yell(1 - p === 0 ? me : 1 - me, 'missed') }
    for (const l of lineUp.filter(l => l[0] <= now)) { lineUp.splice(lineUp.indexOf(l), 1); if (!phase() || l[3] === 9) yell(l[1], l[2], l[3], l[4]) }
    // When it goes quiet, they carry on the argument they were having before.
    if (!phase() && now > quietAt + 1.6 && !lineUp.length && time > 4) {
      const r = 'row' + (1 + rowNo++ % 4), first = { row1: 0, row2: 1, row3: 0, row4: 1 }[r], again = chance(.55); let d = yell(first, r, 1, 1)
      if (d) { lineUp.push([now + d + .15, 1 - first, r, 1, 1]); if (again) { const e = now + d + .3 + (clips[`${WHO[1 - first]}_${r}_1`]?.buf.duration ?? 1); lineUp.push([e, first, r, 1, 2], [e + (clips[`${WHO[first]}_${r}_2`]?.buf.duration ?? 1) + .15, 1 - first, r, 1, 2]) } }
    }
  }
  for (const n of [0, 1]) { const v = talk[n], e = now < v.free ? v.env[(now - v.at) * 30 | 0] ?? 0 : 0; mouths[n] = mix(mouths[n], lim(e * 1.3, 0, 1), 1 - Math.exp(-dt * 26)); folk[n].jaw = Math.max(mouths[n], mode === 'fight' && n !== me && who(1, 'swing') < .3 ? .25 : 0) }
}
{ const draw = frame; frame = (dt, now) => { chatter(dt); draw(dt, now) } }
window.housefight.frame = (dt, now) => frame(dt, now); window.housefight.clips = clips; window.housefight.unpack = () => unpack(); window.housefight.prime = () => wake()
