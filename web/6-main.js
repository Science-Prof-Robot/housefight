// ---- Stage -------------------------------------------------------------------
const canvas = $('view')
const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.autoClear = false
const cam = new T.PerspectiveCamera(74, 1, .05, 40), handCam = new T.PerspectiveCamera(56, 1, .01, 10)
cam.rotation.order = 'YXZ'
let sharp = Math.min(devicePixelRatio || 1, 2)
function size() {
  const w = innerWidth || 800, h = innerHeight || 600
  gl.setPixelRatio(sharp); gl.setSize(w, h, false)
  cam.aspect = handCam.aspect = w / h; cam.fov = w < h ? 88 : 74
  cam.updateProjectionMatrix(); handCam.fov = w < h ? 74 : 56; handCam.updateProjectionMatrix()
}
addEventListener('resize', size); size()


const saved = (() => { try { return JSON.parse(localStorage.getItem('housefight') || '{}') } catch { return {} } })()
let me = saved.me === 1 ? 1 : 0, level = [0, 1, 2].includes(saved.level) ? saved.level : 1, streak = saved.streak | 0
const save = () => { try { localStorage.setItem('housefight', JSON.stringify({ me, level, streak })) } catch {} }

const folk = [person(0), person(1)]; folk.forEach(j => scene.add(j.g))
const arms = [0, 1].map(n => [ownArm(n, 1), ownArm(n, -1)])
reset(1)
const things = [], KIND = []
for (let i = 0; i < N; i++) { KIND.push(item(i, 'kind')); const g = thing(KIND[i], i); g.userData.flat = 1; g.userData.pop = 1; things.push(g); scene.add(g) }
const grips = {}
const inHand = k => grips[k] ??= (() => { const g = thing(k, 1); near.add(g); return g })()
// How each kind sits in the fist: tilt, then offset.
const HOLD = { 2: [[1.5, 0, .1], [0, .2, -.02]], 12: [[1.5, 0, 0], [0, .19, -.02]], 13: [[0, 0, 1.45], [0, .09, 0]], 14: [[0, 0, 1.35], [0, .14, 0]], 15: [[-.2, 0, 0], [0, .07, 0]], 1: [[1.35, 0, 0], [0, .1, -.02]], 5: [[-.15, 0, 0], [0, .05, 0]], 10: [[-1, 0, 0], [0, .04, -.03]], 3: [[1.2, .3, 0], [0, .1, -.03]], 9: [[1.2, 0, 0], [0, .08, -.02]] }
const hold = k => HOLD[k] || [[0, .5, 0], [0, .06 + R[k] * .45, -.03]]

// A white shell round whatever you would grab.
const halo = {}, haloMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide })
haloMat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * .011;') }
const haloFor = k => halo[k] ??= (() => { const g = thing(k); g.traverse(o => { if (o.isMesh) { o.material = haloMat; o.castShadow = false } }); g.visible = false; scene.add(g); return g })()

// ---- Bits, words and stars ---------------------------------------------------
const BITS = 260, bitMesh = new T.InstancedMesh(new T.TetrahedronGeometry(.04), new T.MeshStandardMaterial({ roughness: .4, side: 2 }), BITS), bits = []
bitMesh.castShadow = true; bitMesh.frustumCulled = false; scene.add(bitMesh)
for (let i = 0; i < BITS; i++) { bits.push({ life: 0, p: new T.Vector3(), v: new T.Vector3(), r: new T.Euler(), s: 1 }); bitMesh.setColorAt(i, new T.Color(1, 1, 1)) }
let nextBit = 0
const tint = new T.Color(), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3()
function burst(x, y, z, color, n, speed, s = 1) {
  for (let i = 0; i < n; i++) {
    const b = bits[nextBit]; b.life = rnd(2.6, 1.2); b.p.set(x, y, z); b.v.set(rnd(1, -1), rnd(1.3, -.2), rnd(1, -1)).multiplyScalar(speed); b.r.set(rnd(6), rnd(6), rnd(6)); b.s = s * rnd(1.4, .5)
    bitMesh.setColorAt(nextBit, tint.set(color).multiplyScalar(rnd(1.1, .75))); nextBit = (nextBit + 1) % BITS
  }
  bitMesh.instanceColor.needsUpdate = true
}
function moveBits(dt) {
  bits.forEach((b, i) => {
    if (b.life > 0) { b.life -= dt; b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < .02) { b.p.y = .02; b.v.y *= -.3; b.v.x *= .7; b.v.z *= .7 } else { b.r.x += dt * 9; b.r.y += dt * 7 } b.p.x = lim(b.p.x, -5.97, 5.97); b.p.z = lim(b.p.z, -4.47, 4.47) }
    // Shrink pieces that fly at the eye, or one shard fills the screen.
    const s = b.life > 0 ? b.s * Math.min(1, b.life * 3) * lim((b.p.distanceTo(cam.position) - .45) * 1.4, 0, 1) : 0
    bitMesh.setMatrixAt(i, M.compose(b.p, Q.setFromEuler(b.r), V.set(s, s, s)))
  }); bitMesh.instanceMatrix.needsUpdate = true
}
const words = [], wordTex = {}
function shout(text, x, y, z, big = 1, color = '#f7b32b') {
  const key = text + color
  wordTex[key] ??= paint(512, 256, c => {
    c.translate(256, 128); c.fillStyle = color; c.strokeStyle = '#2a1a2e'; c.lineWidth = 12; c.lineJoin = 'round'; c.beginPath()
    for (let i = 0; i < 28; i++) { const a = i * Math.PI / 14, r = i % 2 ? .74 : 1; c.lineTo(Math.cos(a) * 240 * r, Math.sin(a) * 116 * r) } c.closePath(); c.fill(); c.stroke()
    c.font = '400 92px "Lilita One",Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; const w = Math.min(1, 330 / c.measureText(text).width); c.scale(w, w); c.strokeText(text, 0, 4); c.fillStyle = '#fff'; c.fillText(text, 0, 4)
  })
  const s = new T.Sprite(new T.SpriteMaterial({ map: wordTex[key], depthTest: false, transparent: true, toneMapped: false })); s.position.set(x, y, z); s.material.rotation = rnd(.25, -.25); s.userData = { t: 0, big }; s.renderOrder = 5; scene.add(s); words.push(s)
}
function moveWords(dt) {
  for (let i = words.length; i--;) { const s = words[i], u = s.userData; u.t += dt; const e = Math.min(1, u.t * 11), w = .72 * u.big * (e + Math.sin(e * Math.PI) * .4); s.scale.set(w, w / 2, 1); s.position.y += dt * .35; s.material.opacity = lim(4 - u.t * 5, 0, 1); if (u.t > .8) { scene.remove(s); s.material.dispose(); words.splice(i, 1) } }
}
const stars = new T.Group(); for (let i = 0; i < 5; i++) { const s = mesh(new T.OctahedronGeometry(.05), mat(0xf7b32b, { emissive: 0xf7b32b, emissiveIntensity: .8 }), Math.cos(i * 1.257) * .26, 0, Math.sin(i * 1.257) * .26, stars); s.castShadow = false } stars.visible = false; scene.add(stars)

// ---- Controls ----------------------------------------------------------------
let mode = 'menu', yaw = 0, pitch = 0, touch = false, free = false
const keys = new Set(), mouse = { hit: false, guard: false, edge: 0 }, stick = { x: 0, y: 0, id: null }
let grabTap = 0, latch = false
const locked = () => document.pointerLockElement === canvas
async function lock() { if (touch) return; try { await canvas.requestPointerLock() ; } catch { free = true } setTimeout(() => { if (!locked() && mode === 'fight') free = true }, 400) }
const press = () => { mouse.hit = true; latch = canGrab(); if (latch) grabTap = .18 }
const release = () => { mouse.hit = false; latch = false }
// With empty hands a click grabs, unless the rival is close enough to punch.
function canGrab() {
  if (mode !== 'fight' || who(0, 'held') !== EMPTY) return false
  const d = Math.hypot(who(0, 'x') - who(1, 'x'), who(0, 'z') - who(1, 'z')), a = Math.atan2(-(who(1, 'x') - who(0, 'x')), -(who(1, 'z') - who(0, 'z'))) - yaw
  if (d < 1.3 && Math.cos(a) > .7) return false
  return blood.hf_target(at.people, 2, at.items, N) !== EMPTY
}
const turnBy = (dx, dy, k = .0023) => { yaw -= dx * k; pitch = lim(pitch - dy * k, -1.35, 1.35) }
addEventListener('keydown', e => {
  if (e.code === 'Tab') return
  if (mode === 'fight') { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat) { if (e.code === 'KeyE') grabTap = .18; if (e.code === 'KeyF') press(); if (e.code === 'KeyP' || e.code === 'Escape') pause() } }
  if (e.code === 'KeyM' && !e.repeat) toggleSound()
  keys.add(e.code)
})
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyF') release() })
addEventListener('blur', () => { keys.clear(); release(); mouse.guard = false; if (mode === 'fight') pause() })
canvas.addEventListener('contextmenu', e => e.preventDefault())
canvas.addEventListener('mousedown', e => { if (mode !== 'fight' || touch) return; if (!locked() && !free) lock(); if (e.button === 0) press(); if (e.button === 2) mouse.guard = true })
addEventListener('mouseup', e => { if (touch) return; if (e.button === 0) release(); if (e.button === 2) mouse.guard = false })
addEventListener('mousemove', e => {
  if (mode !== 'fight' || touch) return
  if (locked()) { if (Math.abs(e.movementX) < 400) turnBy(e.movementX, e.movementY) }
  else if (free) { turnBy(e.movementX, e.movementY, .0045); const u = e.clientX / innerWidth; mouse.edge = u < .1 ? 1 : u > .9 ? -1 : 0 }
})
document.addEventListener('pointerlockchange', () => { if (locked()) { free = false; mouse.edge = 0 } else if (mode === 'fight' && !free) pause() })
// Touch: left thumb walks, anywhere else looks.
let eye = null
const useTouch = () => { if (!touch) { touch = true; document.body.classList.add('touch') } }
if (matchMedia('(pointer: coarse)').matches) useTouch()
addEventListener('touchstart', useTouch, { passive: true, capture: true })
addEventListener('keydown', () => { if (touch) { touch = false; document.body.classList.remove('touch'); $('pads').hidden = true } })
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || mode !== 'fight') return
  if (e.clientX < innerWidth * .42 && e.clientY > innerHeight * .4 && stick.id === null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY } else eye = { id: e.pointerId, x: e.clientX, y: e.clientY }
})
addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) { const x = (e.clientX - stick.ox) / 48, y = (e.clientY - stick.oy) / 48, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; $('stick').firstElementChild.style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)` }
  else if (eye && e.pointerId === eye.id) { turnBy(e.clientX - eye.x, e.clientY - eye.y, .0062); eye.x = e.clientX; eye.y = e.clientY }
})
const lift = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = '' } if (eye?.id === e.pointerId) { eye = null } }
addEventListener('pointerup', lift); addEventListener('pointercancel', lift)
const pad = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); if (id === 'bAct') eye = { id: e.pointerId, x: e.clientX, y: e.clientY }; down() }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, up) }
pad('bAct', press, release); pad('bJump', () => keys.add('Space'), () => keys.delete('Space')); pad('bGuard', () => mouse.guard = true, () => mouse.guard = false)

// ---- Menus -------------------------------------------------------------------
const choose = (id, get, set) => { const draw = () => { for (const b of $(id).children) b.setAttribute('aria-pressed', +b.dataset.v === get()) }; $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set(+b.dataset.v); draw(); save() } }); draw() }
choose('who', () => me, v => me = v); choose('level', () => level, v => level = v)
let tally, time = 0, slow = 0, lastHeld = EMPTY, threw = [0, 0]
function fight() {
  wake(); reset(level); mode = 'fight'; yaw = pitch = 0; time = slow = 0; shake = 0; koAt = 0; lag = [1, 1]; tally = { hits: 0, thrown: 0, broken: 0 }; threw = [0, 0]
  keys.clear(); release(); mouse.guard = false; latch = true
  $('menu').hidden = $('over').hidden = true; $('hud').hidden = false; $('pads').hidden = !touch; $('sound').hidden = touch
  $('you').firstElementChild.textContent = 'You'; $('them').firstElementChild.textContent = LOOKS[1 - me].name
  things.forEach(g => { g.userData.flat = 1; g.userData.pop = 1 }); call('Fight!'); tone(660, .5, .3, 'triangle'); tone(990, .6, .25, 'triangle', 990, .12)
  canvas.focus({ preventScroll: true }); free = false; lock()
}
function finish() {
  mode = 'over'; const won = phase() === 1; streak = won ? streak + 1 : 0; save(); if (locked()) document.exitPointerLock()
  $('verdict').textContent = won ? 'You won!' : 'Knocked out!'
  $('line').textContent = won ? (streak > 1 ? `${LOOKS[1 - me].name} is out cold. That's ${streak} in a row.` : `${LOOKS[1 - me].name} is out cold on the floor.`) : `${LOOKS[1 - me].name} had ${Math.ceil(who(1, 'health'))} health left.`
  $('stats').innerHTML = [[tally.hits, 'hits landed'], [tally.thrown, 'things thrown'], [tally.broken, 'things broken']].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('')
  $('again').textContent = 'Fight again'; $('stats').hidden = false; $('over').hidden = false; $('pads').hidden = true; $('again').focus()
}
function pause() { if (mode !== 'fight') return; mode = 'pause'; $('verdict').textContent = 'Paused'; $('line').textContent = 'The mug is still in the air.'; $('stats').hidden = true; $('again').textContent = 'Back to the fight'; $('over').hidden = false; $('pads').hidden = true; if (locked()) document.exitPointerLock() }
$('start').onclick = fight
$('again').onclick = () => { if (mode !== 'pause') return fight(); mode = 'fight'; release(); latch = true; keys.clear(); $('over').hidden = true; $('pads').hidden = !touch; free = false; lock() }
$('change').onclick = () => { mode = 'menu'; reset(1); $('over').hidden = true; $('hud').hidden = true; $('pads').hidden = true; $('sound').hidden = false; $('menu').hidden = false }
function toggleSound() { hush = !hush; $('sound').textContent = hush ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', !hush); if (out) out.gain.value = hush ? 0 : .5 }
$('sound').onclick = toggleSound
let callT = 0; function call(t) { $('call').textContent = t; callT = 1.1 }

// ---- What happened this step -------------------------------------------------
let heard = () => {}   // the realistic version adds voices here
let shake = 0, koAt = 0, lag = [1, 1]
function hear(x, z) { return lim(1.15 - Math.hypot(x - who(0, 'x'), z - who(0, 'z')) / 11, .25, 1) }
function events() {
  look(); const n = u32[at.game / 4 + 1]
  for (let i = 0; i < n; i++) {
    const o = at.log / 4 + i * 7, what = u32[o], w = u32[o + 1], a = f32[o + 2], b = f32[o + 3], x = f32[o + 4], y = f32[o + 5], z = f32[o + 6], v = hear(x, z)
    heard(what, w, a, b, x, y, z)
    if (what === 1) { hiss(500, .22, .35 * v, 1.2, 1800); threw[w] = 1; if (w === 0) tally.thrown++ }
    if (what === 2) {
      if (w === 1) { tally.hits++; shout(b === 2 ? 'HEAD!' : a > 6 && lastKind[1] !== undefined ? NOISE[lastKind[1]] : 'POW', x, y + .15, z, b === 2 ? 1.25 : 1, b === 2 ? '#e5383b' : '#f7b32b'); burst(x, y, z, 0xf7b32b, 6, 2, .6) }
      else shake = Math.min(1, .35 + a / 22)
      thump(.8); if (a !== 5) knock(lastKind[w] ?? 3, .7)
    }
    if (what === 3) { smash(v); burst(x, y, z, DUST[a], 22, 2.6); if (a === 11) burst(x, y, z, 0x3f9b4f, 10, 2); if (tally) tally.broken++ }
    if (what === 4) knock(a, lim(b / 9, .08, .8) * v)
    if (what === 5) { tone(300, .08, .25 * v, 'triangle', 620); threw[w] = 0 }
    if (what === 6) { hiss(900, .1, .25 * v, 1, 1600); threw[w] = 0 }
    if (what === 7) { thump(.45); tone(210, .12, .3, 'square', 120); if (w === 0) shake = .25; else shout('BLOCKED', x, y + .2, z, .9, '#2f55b5') }
    if (what === 8) { slow = 1.5; koAt = 0; call('K.O.!'); thump(1); for (const [f, t] of [[523, 0], [415, .16], [330, .32], [262, .5]]) tone(f, .5, .25, 'triangle', f, t) }
    if (what === 9) things[w].userData.pop = 0
    if (what === 10) thump(.25 * v)
    if (what === 11) { tone(500, .1, .35, 'triangle', 1100); if (w === 0) call('Caught it!'); else shout('CAUGHT', x, y + .3, z, .9, '#2a9d8f') }
  }
}
// The item in flight from each side, so a hit can sound like what it was.
const lastKind = [], TP = new T.Vector3()
function flights() { for (let i = 0; i < N; i++) if (item(i, 'state') === 1 && item(i, 'live')) lastKind[1 - item(i, 'owner')] = KIND[i] }

// ---- Drawing -----------------------------------------------------------------
const swayed = { x: 0, y: 0, yaw: 0, pitch: 0 }
const about = (p, t) => ({ speed: Math.hypot(who(p, 'vx'), who(p, 'vz')), pace: who(p, 'pace'), ground: who(p, 'ground'), charge: who(p, 'charge'), swing: who(p, 'swing'), stun: who(p, 'stun'), guard: who(p, 'guard'), side: who(p, 'side'), health: who(p, 'health'), held: who(p, 'held') !== EMPTY, threw: threw[p] })
function drawThings(dt, handOf) {
  for (let i = 0; i < N; i++) {
    const g = things[i], u = g.userData, st = item(i, 'state'), owner = item(i, 'owner')
    u.pop = Math.min(1, u.pop + dt * 3); g.visible = st !== 3 && !(st === 2 && owner === 0 && mode !== 'menu')
    if (!g.visible) continue
    if (st === 2) {
      const h = handOf(owner), [r, o] = hold(KIND[i]); h.updateWorldMatrix(true, false)
      g.position.set(o[0], -o[1], -o[2]).applyMatrix4(h.matrixWorld); h.getWorldQuaternion(g.quaternion); g.quaternion.multiply(Q.setFromEuler(new T.Euler(r[0] + Math.PI, r[1], r[2]))); u.flat = 0; g.scale.setScalar(1); continue
    }
    u.flat = st === 0 ? Math.min(1, u.flat + dt * 6) : 0
    const settle = u.flat, r = R[KIND[i]], q = 1 - settle
    g.position.set(item(i, 'x'), item(i, 'y') - (r - u.tall / 2) * settle, item(i, 'z'))
    const near0 = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a }
    g.rotation.set(near0(item(i, 'rx')) * q, item(i, 'ry'), near0(item(i, 'rz')) * q)
    const p = u.pop; g.scale.setScalar(p < 1 ? p * (1 + Math.sin(p * Math.PI) * .5) : 1)
  }
}
function drawHands(dt, t) {
  for (const n of [0, 1]) for (const a of arms[n]) a.visible = n === me && mode !== 'menu'
  const [r, l] = arms[me], charge = who(0, 'charge'), swing = who(0, 'swing'), held = who(0, 'held'), sp = Math.min(1, Math.hypot(who(0, 'vx'), who(0, 'vz')) / 3.5) * who(0, 'ground'), w = who(0, 'pace') * 3.1
  const k = 1 - Math.exp(-dt * 16); swayed.x = mix(swayed.x, lim((yaw - swayed.yaw) * 1.2, -.08, .08), k); swayed.y = mix(swayed.y, lim((swayed.pitch - pitch) * 1.2, -.06, .06), k); swayed.yaw = yaw; swayed.pitch = pitch
  const bx = Math.sin(w) * .014 * sp + swayed.x, by = -Math.abs(Math.cos(w)) * .018 * sp + Math.sin(t * 1.9) * .004 + swayed.y - (who(0, 'ground') ? 0 : .03)
  const narrow = handCam.aspect < 1 ? .62 : Math.min(1, handCam.aspect / 1.5)
  let R3 = [.27 * narrow, -.22, -.6, .36, .26, 0], L3 = [-.29 * narrow, -.27, -.6, .36, -.26, 0]
  if (held !== EMPTY) { R3 = [.29 * narrow, -.25, -.58, .5, .2, 0]; L3 = [-.3 * narrow, -.34, -.56, .36, -.24, 0] }
  if (charge > 0) { const j = charge >= 1 ? Math.sin(t * 60) * .004 : 0; R3 = [mix(.31, .37, charge) * narrow + j, mix(-.2, -.02, charge) + j, mix(-.56, -.38, charge), mix(.6, 1.15, charge), .1, 0]; L3 = [-.16 * narrow, -.16, -.68, .3, -.2, 0] }
  if (who(0, 'guard')) { R3 = [.1, -.1, -.46, 1.15, .75, .1]; L3 = [-.1, -.13, -.44, 1.15, -.75, -.1] }
  if (swing < .34) { const p = Math.sin(Math.min(1, swing / .34) ** .6 * Math.PI); const hit = threw[0] || who(0, 'side') < 0 ? R3 : L3, s = hit === R3 ? 1 : -1; hit[0] = mix(hit[0], s * .06, p); hit[1] = mix(hit[1], -.1, p); hit[2] = mix(hit[2], -.92, p); hit[3] = mix(hit[3], .12, p) }
  const q = swing < .34 ? 1 - Math.exp(-dt * 40) : k
  for (const [g, P] of [[r, R3], [l, L3]]) { g.position.set(mix(g.position.x, P[0] + bx, q), mix(g.position.y, P[1] + by, q), mix(g.position.z, P[2], q)); g.rotation.set(mix(g.rotation.x, P[3], q), mix(g.rotation.y, P[4], q), mix(g.rotation.z, P[5], q)) }
  for (const g of Object.values(grips)) g.visible = false
  if (held !== EMPTY) { const kd = KIND[held], g = inHand(kd), [tilt, off] = hold(kd); g.visible = true; g.scale.setScalar(.74); g.position.set(r.position.x + off[0] * .74, r.position.y + off[1] * .74, r.position.z + off[2] * .74 - .05); g.rotation.set(tilt[0] + (charge > 0 ? charge * .7 : 0), tilt[1], tilt[2]) }
}
const bar = (id, h, p) => { const [a, b] = $(id).querySelectorAll('i'); a.style.transform = b.style.transform = `scaleX(${h / 100})`; $(id).classList.toggle('low', h <= 30) }
const put = (id, text) => { const e = $(id); if (e.textContent !== text) e.textContent = text }
function hud(dt) {
  const h = who(0, 'health'); bar('you', h, 0); bar('them', who(1, 'health'), 1)
  $('breath').style.transform = `scaleX(${who(0, 'stamina')})`; $('breath').style.background = who(0, 'winded') ? '#e5383b' : '#fff'
  put('clock', `${time / 60 | 0}:${String(time % 60 | 0).padStart(2, '0')}`)
  const c = who(0, 'charge'); $('ring').setAttribute('stroke-dasharray', `${c * 151} 151`); $('ring').setAttribute('stroke', c >= 1 ? '#e5383b' : '#f7b32b')
  const held = who(0, 'held'), free0 = held === EMPTY, aim = free0 && mode === 'fight' && !phase() ? blood.hf_target(at.people, 2, at.items, N) : EMPTY
  for (const g of Object.values(halo)) g.visible = false
  $('prompt').hidden = aim === EMPTY
  if (aim !== EMPTY) { const kd = KIND[aim], g = haloFor(kd), s = things[aim]; g.visible = true; g.position.copy(s.position); g.quaternion.copy(s.quaternion); g.scale.copy(s.scale); put('prompt', `${item(aim, 'live') ? 'Catch the ' : 'Grab the '}${NAMES[kd]}`) }
  put('held', free0 ? '' : NAMES[KIND[held]][0].toUpperCase() + NAMES[KIND[held]].slice(1))
  if (touch) put('bAct', free0 ? (aim === EMPTY ? 'Punch' : 'Grab') : 'Throw')
  $('hurt').style.opacity = Math.max(lim(.85 - who(0, 'hurt') * 1.6, 0, 1), h < 25 && h > 0 ? .22 + Math.sin(performance.now() / 220) * .1 : 0)
  const dx = who(1, 'x') - who(0, 'x'), dz = who(1, 'z') - who(0, 'z'); let a = Math.atan2(-dx, -dz) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a))
  $('where').hidden = Math.abs(a) < .62 || mode !== 'fight' || phase() > 0; $('where').style.transform = `rotate(${-a}rad)`
  // Light up the keys that are down, and dim what cannot be done right now.
  const lit = { move: ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].some(k => keys.has(k)), jump: keys.has('Space'), grab: free0 && mouse.hit, throw: c > 0, block: mouse.guard || keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyQ'), take: grabTap > 0 }
  for (const e of $('tips').children) { const k = e.dataset.k; e.classList.toggle('on', !!lit[k]); e.classList.toggle('off', k === 'throw' ? free0 : k === 'grab' ? !free0 : k === 'take' ? aim === EMPTY : false) }
  put('tipGrab', free0 && aim !== EMPTY ? 'Grab' : 'Punch')
  callT -= dt; $('call').style.opacity = lim(callT * 3, 0, 1); $('call').style.transform = `scale(${1 + Math.max(0, callT - .9) * 2.5})`
}
let frame = (dt, now) => {
  const t = now / 1000; look()
  if (mode === 'menu') {
    // The poster: both of them squaring up on the dining table.
    const T0 = .76, base = { speed: 0, pace: 0, ground: 1, charge: 0, swing: 9, stun: 0, guard: 0, side: 1, health: 100, held: true, threw: 0 }
    ;[me, 1 - me].forEach((n, i) => { const j = folk[n]; j.g.position.set(1.4, T0, i ? -.62 : .62); j.g.rotation.set(0, i ? .25 : Math.PI - .25, 0); pose(j, { ...base, charge: .35 + Math.sin(t * 1.3 + i * 2.2) * .3 }, t + i, dt) })
    const want = { 25: 0, 19: 1 }; drawThings(dt, () => null)
    for (const [i, s] of Object.entries(want)) { const g = things[i], h = folk[s ? 1 - me : me].R.ha, [r, o] = hold(KIND[i]); h.updateWorldMatrix(true, false); g.position.set(o[0], -o[1], -o[2]).applyMatrix4(h.matrixWorld); h.getWorldQuaternion(g.quaternion); g.quaternion.multiply(Q.setFromEuler(new T.Euler(r[0] + Math.PI, r[1], r[2]))) }
    for (const i of [14, 15, 16, 17, 18]) things[i].visible = false
    const tall = innerWidth <= 760, w = Math.sin(t * .25) * .12
    if (tall) { cam.position.set(-2.9, 1.7, w); cam.lookAt(1.4, .55, 0) } else { cam.position.set(-1.75, 1.45, .3 + w); cam.lookAt(1.4, 1.5, -1.15 + w * .3) }
  } else {
    if (mode === 'fight' || mode === 'over') {
      const rate = slow > 0 ? .28 : 1; slow = Math.max(0, slow - dt)
      const go = mode === 'fight', on = (...c) => c.some(k => keys.has(k)), f = go ? on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - stick.y : 0, s = go ? on('KeyD') - on('KeyA') + stick.x : 0
      if (go) { yaw += (on('ArrowLeft') - on('ArrowRight') + mouse.edge) * dt * 2.4; if (phase() === 0) time += dt }
      grabTap -= dt; const b = (on('Space') ? 1 : 0) | (mouse.hit && !latch ? 2 : 0) | (grabTap > 0 ? 4 : 0) | (mouse.guard || on('ShiftLeft', 'ShiftRight', 'KeyQ') ? 8 : 0)
      if (grabTap > 0 && who(0, 'held') !== EMPTY) grabTap = 0
      flights(); blood.hf_step(at.game, 1, at.people, 2, at.items, N, at.log, 64, f, s, yaw, pitch, go ? b : 0, dt * rate); events()
    }
    const over = phase(), rival = folk[1 - me]; folk[me].g.visible = false
    if (over) koAt += dt
    const fall = over ? 1 - Math.exp(-Math.max(0, koAt - .1) * 4) : 0
    rival.g.position.set(who(1, 'x'), who(1, 'y'), who(1, 'z')); rival.g.rotation.set(0, who(1, 'yaw') + Math.PI, 0); rival.g.rotation.order = 'YXZ'
    const s = about(1); if (over === 2) s.cheer = true; if (over === 1) { s.stun = 1; s.swing = 9; rival.g.rotation.x = -fall * 1.45; rival.g.position.y += fall * .12 }
    pose(rival, s, t, dt)
    stars.visible = over === 1 || s.stun > .2; if (stars.visible) { rival.head.getWorldPosition(stars.position); stars.position.y += .36; stars.rotation.y = t * 4 }
    const sp = Math.min(1, Math.hypot(who(0, 'vx'), who(0, 'vz')) / 3.5) * who(0, 'ground'), w = who(0, 'pace') * 3.1
    shake = Math.max(0, shake - dt * 2.4); const k = shake * shake
    cam.position.set(who(0, 'x'), who(0, 'y') + 1.58 + Math.abs(Math.cos(w)) * .035 * sp, who(0, 'z'))
    cam.rotation.set(lim(pitch + k * Math.sin(t * 47) * .09 + k * .12, -1.5, 1.5), yaw + k * Math.sin(t * 39) * .08, k * Math.sin(t * 31) * .14)
    if (over === 2) { cam.position.y = mix(cam.position.y, who(0, 'y') + .28, fall); cam.rotation.z = fall * 1.15; cam.rotation.x = mix(cam.rotation.x, .22, fall) }
    drawThings(dt, p => p === 1 ? rival.R.ha : rival.R.ha)
    drawHands(dt, t); hud(dt)
    if (over && koAt > 2.6 && mode === 'fight') finish()
  }
  if (mode === 'menu') { stars.visible = false; drawHands(dt, t); for (const g of Object.values(halo)) g.visible = false }
  moveBits(dt); moveWords(dt)
  paintFrame()
}
let paintFrame = () => {
  gl.clear(); gl.render(scene, cam)
  if (mode !== 'menu' && !(phase() === 2)) { gl.clearDepth(); gl.render(near, handCam) }
}

// ---- Go ----------------------------------------------------------------------
let last = 0, slowFrames = 0
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now
  // Trade sharpness for speed on a struggling machine.
  if (dt > .028) { if (++slowFrames > 50 && sharp > .75) { sharp = Math.max(.75, sharp * .8); slowFrames = 0; size() } } else slowFrames = Math.max(0, slowFrames - 1)
  frame(dt, now); if (!window.housefight.stop) requestAnimationFrame(loop)
}
window.housefight = { frame, who, item, blood, at, phase, look: (y, p) => { yaw = y; pitch = p }, keys, press, release, mode: () => mode, stop: false, info: gl.info }
$('start').disabled = false; $('start').textContent = 'Start the fight'
document.fonts?.load('92px "Lilita One"').catch(() => {})
requestAnimationFrame(loop)
