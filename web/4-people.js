// ---- People ------------------------------------------------------------------
const LOOKS = [
  { name: 'Max', skin: 0xe0a07a, hair: 0x4a2c1c, top: 0x2f55b5, trim: 0xfff4dc, legs: 0x5d6b94, shoe: 0xe5383b },
  { name: 'Mia', skin: 0xb97850, hair: 0x20141c, top: 0xd6336c, trim: 0xf7b32b, legs: 0x5b4a86, shoe: 0xfff4dc },
]
/** A jointed cartoon person, 1.78 m tall, facing +z. */
function person(n) {
  const L = LOOKS[n], girl = n === 1, g = new T.Group(), j = { g }
  const skin = mat(L.skin, { roughness: .6 }), top = mat(L.top, { roughness: .9 }), legs = mat(L.legs, { roughness: .9 }), hair = mat(L.hair, { roughness: .7 }), trim = mat(L.trim, { roughness: .8 })
  const joint = (p, x, y, z) => { const o = new T.Group(); o.position.set(x, y, z); p.add(o); return o }
  j.hips = joint(g, 0, .86, 0)
  mesh(pill(.135, .06), legs, 0, .0, 0, j.hips).scale.set(1.15, .8, .85)
  j.chest = joint(j.hips, 0, .06, 0)
  const body = mesh(lathe(girl ? [[0, -.06], [.13, -.05], [.15, 0], [.125, .14], [.165, .33], [.15, .45], [.07, .52], [0, .53]] : [[0, -.06], [.15, -.05], [.165, 0], [.165, .14], [.2, .34], [.185, .46], [.08, .53], [0, .54]], 24), top, 0, 0, 0, j.chest); body.scale.z = .72
  if (girl) for (const y of [.08, .2, .32]) { const s = mesh(ring([.142, .14, .164][[.08, .2, .32].indexOf(y)], .013), trim, 0, y, 0, j.chest); s.rotation.x = Math.PI / 2; s.scale.y = .74 }
  else { mesh(ring(.1, .035), top, 0, .51, -.01, j.chest).rotation.x = Math.PI / 2 - .2; mesh(rbox(.2, .11, .03, .014), mat(0x274798, { roughness: .9 }), 0, .1, .115, j.chest); for (const x of [-.04, .04]) mesh(pill(.006, .11), trim, x, .4, .137, j.chest) }
  mesh(tube(.055, .06, .12), skin, 0, .56, 0, j.chest)
  // Head.
  const h = j.head = joint(j.chest, 0, .6, 0)
  mesh(ball(.155, 28), skin, 0, .12, 0, h).scale.set(.95, 1.1, .98); mesh(ball(.11), skin, 0, .035, .03, h).scale.set(1, .7, .95)
  for (const s of [-1, 1]) {
    mesh(ball(.034, 12), skin, s * .148, .11, 0, h).scale.x = .5
    const e = mesh(ball(.036, 16), mat(0xffffff, { roughness: .2 }), s * .056, .135, .125, h); e.scale.z = .5
    mesh(ball(.018, 12), mat(0x2a1a2e, { roughness: .1 }), s * .053, .133, .144, h).scale.z = .5
    const b = mesh(rbox(.066, girl ? .012 : .02, .02, .006), hair, s * .056, .185, .143, h); b.rotation.z = s * .3
    if (girl) for (const k of [0, 1]) { const l = mesh(rbox(.022, .006, .006, .002), hair, s * (.092 + k * .003), .15 - k * .014, .128, h); l.rotation.z = s * .5 }
  }
  mesh(ball(.02, 12), skin, 0, .1, .158, h).scale.y = 1.2
  j.mouth = mesh(rbox(.066, .026, .014, .006), 0x5b1420, 0, .042, .137, h); mesh(rbox(.056, .009, .016, .003), 0xffffff, 0, .008, .001, j.mouth)
  // Hair.
  const cap = mesh(new T.SphereGeometry(.168, 28, 16, 0, 7, 0, 1.75), hair, 0, .135, -.016, h); cap.rotation.x = -.72; cap.scale.set(.95, 1.08, 1)
  if (girl) {
    mesh(ball(.06), hair, 0, .235, -.13, h); j.tail = joint(h, 0, .24, -.17); for (let k = 0; k < 5; k++) mesh(ball(.062 - k * .007), hair, 0, -k * .062, -.012 * k, j.tail)
    mesh(ring(.036, .013), trim, 0, .24, -.155, h)
    for (const s of [-1, 1]) { mesh(ball(.012), mat(0xe8c25a, steel), s * .152, .068, .005, h); const f = mesh(ball(.06), hair, s * .075, .235, .085, h); f.scale.set(1.25, .5, .8); f.rotation.z = -s * .45 }
  } else {
    for (let k = 0; k < 6; k++) { const t = mesh(ball(.052, 12), hair, (k - 2.5) * .043, .275 + Math.sin(k * .7) * .012, .075, h); t.scale.set(.8, 1.05, 1.25); t.rotation.x = -.5 }
    for (const s of [-1, 1]) mesh(rbox(.018, .075, .05, .008), hair, s * .142, .12, .03, h)
    mesh(ball(.1), mat(0xc98a66, { roughness: .8 }), 0, .022, .041, h).scale.set(1, .52, .93)
  }
  // Signs of a fight, shown as health drops.
  j.plaster = joint(h, .075, .215, .118); const pl = mesh(rbox(.075, .026, .008, .004), 0xf6d0a8, 0, 0, .012, j.plaster); const p2 = mesh(rbox(.075, .026, .008, .004), 0xf6d0a8, 0, 0, .013, j.plaster); pl.rotation.z = .7; p2.rotation.z = -.7; j.plaster.rotation.set(-.35, .4, 0)
  j.shiner = mesh(ball(.05), mat(0x6b3a78, { transparent: true, opacity: .75 }), -.056, .13, .112, h); j.shiner.scale.z = .55
  // Limbs. Facing +z, their right side is -x.
  const arm = s => {
    const sh = joint(j.chest, s * (girl ? .185 : .215), .43, 0); mesh(ball(.07), top, 0, 0, 0, sh); mesh(pill(.053, .2), top, 0, -.13, 0, sh)
    const el = joint(sh, 0, -.27, 0); mesh(pill(.046, .16), girl ? skin : top, 0, -.1, 0, el); if (girl) mesh(ring(.047, .009), trim, 0, -.17, 0, el).rotation.x = Math.PI / 2
    const ha = joint(el, 0, -.25, 0); mesh(ball(.055), skin, 0, 0, 0, ha).scale.set(.85, 1, 1); mesh(pill(.016, .03), skin, -s * .03, .005, .04, ha); return { sh, el, ha }
  }
  const leg = s => {
    const hi = joint(j.hips, s * .085, -.02, 0); mesh(pill(.078, .27), legs, 0, -.18, 0, hi)
    const kn = joint(hi, 0, -.4, 0); mesh(pill(.058, .27), legs, 0, -.17, 0, kn)
    const sh = mesh(rbox(.11, .1, .25, .045), mat(L.shoe), 0, -.39, .045, kn); mesh(rbox(.115, .03, .26, .012), 0xffffff, 0, -.425, .045, kn); return { hi, kn }
  }
  j.R = arm(-1); j.L = arm(1); j.r = leg(-1); j.l = leg(1)
  g.traverse(o => { if (o.isMesh) o.receiveShadow = false })
  return j
}
const turnTo = (o, x, y = 0, z = 0, k = 1) => { o.rotation.x = mix(o.rotation.x, x, k); o.rotation.y = mix(o.rotation.y, y, k); o.rotation.z = mix(o.rotation.z, z, k) }

/** Pose a person from the state Blood keeps for them. */
let pose = function (j, s, t, dt) {
  const k = 1 - Math.exp(-dt * 18), go = lim(s.speed / 3, 0, 1), w = s.pace * 3.1, S = Math.sin(w), C = Math.cos(w)
  j.g.visible = true
  if (s.ground) { turnTo(j.r.hi, -S * .75 * go, 0, 0, k); turnTo(j.l.hi, S * .75 * go, 0, 0, k); turnTo(j.r.kn, (.15 + Math.max(0, C) * 1.1) * go, 0, 0, k); turnTo(j.l.kn, (.15 + Math.max(0, -C) * 1.1) * go, 0, 0, k) }
  else { turnTo(j.r.hi, -.9, 0, 0, k); turnTo(j.l.hi, -.3, 0, 0, k); turnTo(j.r.kn, 1.3, 0, 0, k); turnTo(j.l.kn, .9, 0, 0, k) }
  j.hips.position.y = .86 + Math.abs(S) * .03 * go + Math.sin(t * 3) * .006
  const lean = s.stun > 0 ? -.38 : .1 + go * .08
  turnTo(j.chest, lean, s.charge * -.55 + (s.swing < .3 ? .5 : 0), 0, k); turnTo(j.head, s.stun > 0 ? -.35 : -.06, 0, s.stun > 0 ? Math.sin(t * 24) * .15 : 0, k)
  let R = [-.75, 0, -.12], Re = -1.55, L = [-.7, 0, .12], Le = -1.6
  if (s.held) { R = [-1.1, 0, -.35]; Re = -1.35 }
  if (s.charge > 0) { R = [mix(-1.5, -3.3, s.charge), 0, -.35]; Re = -1.1; L = [-1.5, 0, .15]; Le = -.25 }
  if (s.swing < .32) { const p = Math.sin(lim(s.swing / .32, 0, 1) * Math.PI); if (s.threw || s.side < 0) { R = [mix(-.8, -1.6, p), 0, .15]; Re = mix(-1.4, -.05, p) } else { L = [mix(-.8, -1.6, p), 0, -.15]; Le = mix(-1.4, -.05, p) } }
  if (s.guard) { R = [-1.35, 0, .42]; L = [-1.35, 0, -.42]; Re = Le = -1.75 }
  if (s.cheer) { R = [-2.9 + Math.sin(t * 9) * .2, 0, -.3]; L = [-2.9 - Math.sin(t * 9) * .2, 0, .3]; Re = Le = -.3; j.hips.position.y += Math.abs(Math.sin(t * 9)) * .06 }
  const q = s.swing < .32 ? 1 - Math.exp(-dt * 45) : k
  turnTo(j.R.sh, ...R, q); turnTo(j.R.el, Re, 0, 0, q); turnTo(j.L.sh, ...L, q); turnTo(j.L.el, Le, 0, 0, q)
  j.mouth.scale.y = s.stun > 0 || s.charge > 0 ? 2 : 1
  if (j.tail) turnTo(j.tail, .25 + go * .5 + Math.sin(w * 2) * .12 * go, 0, S * .25 * go, k)
  j.plaster.visible = s.health < 65; j.shiner.visible = s.health < 35
}

// ---- Your own hands ----------------------------------------------------------
const near = new T.Scene(); near.add(new T.HemisphereLight(0xfff3df, 0xb0705a, 2)); { const l = new T.DirectionalLight(0xffe6bd, 2.2); l.position.set(1, 3, 2); near.add(l) }
/** A forearm and fist reaching along -z, with the wrist at the origin. */
function ownArm(n, s) {
  const L = LOOKS[n], g = new T.Group(), skin = mat(L.skin, { roughness: .6 }), top = mat(L.top, { roughness: .9 }), trim = mat(L.trim, { roughness: .8 })
  const along = (geo, m, z) => { const o = mesh(geo, m, 0, 0, z, g); o.rotation.x = Math.PI / 2; return o }
  along(tube(.036, .05, .16), skin, .07); along(tube(.058, .08, .62), top, n ? .5 : .42)
  if (n) { along(ring(.045, .009), trim, .1).rotation.x = 0; for (const z of [.3, .42, .54]) mesh(ring(.062 + (z - .19) * .036, .008), trim, 0, 0, z, g) } else mesh(ring(.056, .014), top, 0, 0, .125, g)
  const f = new T.Group(); f.position.z = -.055; g.add(f)
  mesh(rbox(.095, .085, .1, .032), skin, 0, 0, 0, f)
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .0235, a = mesh(pill(.0135, .034), skin, x, .02, -.05, f); a.rotation.x = .25; const b = mesh(pill(.013, .026), skin, x, -.018, -.056, f); b.rotation.x = Math.PI / 2.4; if (n) mesh(rbox(.013, .008, .014, .003), mat(0xe5383b, china), x, -.034, -.06, f) }
  const th = mesh(pill(.0155, .042), skin, -s * .046, -.008, -.03, f); th.rotation.set(1.1, 0, s * .5)
  near.add(g); return g
}
