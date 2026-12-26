// ---- Setup and small helpers -------------------------------------------------
const $ = id => document.getElementById(id)
let T
// Our own copy first; the public one if the page was saved without it.
try { T = await import('./three.module.min.js').catch(() => import('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.min.js')) }
catch (e) { $('load').textContent = 'The 3D library could not be loaded. Check your connection and reload.'; throw e }
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b)
const mix = (a, b, t) => a + (b - a) * t
const lim = (x, a, b) => Math.min(b, Math.max(a, x))

const mats = new Map()
function mat(color, o = {}) {
  const key = color + JSON.stringify(o)
  if (!mats.has(key)) mats.set(key, new T.MeshStandardMaterial({ color, roughness: .75, ...o }))
  return mats.get(key)
}
const steel = { metalness: .75, roughness: .28 }
const china = { roughness: .22 }
function mesh(geo, m, x = 0, y = 0, z = 0, parent) {
  const o = new T.Mesh(geo, typeof m === 'object' ? m : mat(m))
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true
  parent?.add(o); return o
}
const boxes = new Map()
/** A box with soft edges, centred on its origin. */
function rbox(w, h, d, r = .03) {
  const key = [w, h, d, r].map(n => n.toFixed(3)).join()
  if (boxes.has(key)) return boxes.get(key)
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01)
  const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r, c = Math.max(r * .001, 0)
  s.moveTo(-a, -b - c); s.lineTo(a, -b - c); s.lineTo(a, b); s.lineTo(-a, b); s.closePath()
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(d - 2 * r, .001), bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1 })
  g.center(); g.computeVertexNormals(); boxes.set(key, g); return g
}
const ball = (r, s = 20) => new T.SphereGeometry(r, s, Math.ceil(s * .7))
const tube = (a, b, h, s = 24, open = false) => new T.CylinderGeometry(a, b, h, s, 1, open)
const pill = (r, l) => new T.CapsuleGeometry(r, l, 6, 14)
const lathe = (pts, s = 28) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), s)
const ring = (r, t, arc = Math.PI * 2) => new T.TorusGeometry(r, t, 8, 26, arc)
function paint(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4
  return t
}

// ---- The game itself: Blood, compiled to WebAssembly -------------------------
const bytes = Uint8Array.from(atob($('wasm').textContent.trim()), c => c.charCodeAt(0))
const blood = (await WebAssembly.instantiate(bytes, {})).instance.exports
blood.__wasm_call_ctors?.()
const N = blood.hf_items()
const room = words => blood.blood_alloc(words * 4, 16) >>> 0
const at = { game: room(14), people: room(40), items: room(18 * N), log: room(7 * 64), box: room(6) }
const F = { x: 0, y: 1, z: 2, vx: 3, vz: 5, yaw: 6, health: 8, stamina: 9, held: 10, charge: 11, swing: 12, stun: 13, guard: 14, ground: 15, hurt: 16, side: 17, pace: 18, winded: 19 }
const I = { kind: 0, state: 1, owner: 2, live: 3, x: 4, y: 5, z: 6, rx: 10, ry: 11, rz: 12 }
let f32, u32
const look = () => { if (f32?.buffer !== blood.memory.buffer) { f32 = new Float32Array(blood.memory.buffer); u32 = new Uint32Array(blood.memory.buffer) } }
const who = (p, k) => { const i = at.people / 4 + p * 20 + F[k]; return k === 'held' || k === 'guard' || k === 'ground' || k === 'winded' ? u32[i] : f32[i] }
const item = (n, k) => { const i = at.items / 4 + n * 18 + I[k]; return I[k] < 4 ? u32[i] : f32[i] }
const phase = () => u32[at.game / 4]
const EMPTY = 999
const reset = level => { blood.hf_new(at.game, 1, at.people, 2, at.items, N, Math.random() * 2 ** 31 | 0, level); look() }
