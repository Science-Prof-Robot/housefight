// ---- Realistic people --------------------------------------------------------
// Two Microsoft Rocketbox avatars (MIT licence). The simple hinged skeleton of the
// cartoon version still does the acting; `fit` makes the real skeleton follow it.
const LOOKS = [{ name: 'Max' }, { name: 'Mia' }]
const AV = [maxGlb, miaGlb], TALL = .945
const v3 = () => new T.Vector3(), qt = () => new T.Quaternion()
function dress(root) {
  root.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false
    for (const m of [o.material].flat()) { m.envMapIntensity = 1; if (m.name === 'head') { m.roughness = .56 } if (m.name === 'opacity') { m.transparent = false; m.alphaTest = .45; m.side = 2 } for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8 } })
}
const frameOf = (d, n) => { const z = d.clone().cross(n).normalize(), y = z.clone().cross(d).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(d, y, z)) }
/** Rest pose of every bone, and the finger bend that makes a fist. */
function study(root) {
  root.updateMatrixWorld(true)
  const bones = {}, list = []
  root.traverse(o => { if (o.isBone) { const k = o.name.replace(/^Bip01_?/, '').replace(/[ _]/g, ''); bones[k] = o; list.push([k, o]) } })
  const pos = k => bones[k].getWorldPosition(v3()), rot = k => bones[k].getWorldQuaternion(qt()), rest = {}
  for (const [k] of list) rest[k] = { q: rot(k), l: bones[k].quaternion.clone(), p: pos(k) }
  for (const s of ['L', 'R']) {
    const u = pos(s + 'Forearm').sub(pos(s + 'UpperArm')).normalize(), f = pos(s + 'Hand').sub(pos(s + 'Forearm')).normalize(), n = u.clone().cross(f).normalize()
    rest[s + 'UpperArm'].f = frameOf(u, n); rest[s + 'Forearm'].f = frameOf(f, n)
    // Palm normal: across the knuckles, times along the hand.
    const along = pos(s + 'Finger2').sub(pos(s + 'Hand')).normalize(), across = pos(s + 'Finger1').sub(pos(s + 'Finger4')).normalize(), palm = along.clone().cross(across).normalize().multiplyScalar(s === 'L' ? 1 : -1)
    rest[s + 'palm'] = palm
    for (let i = 0; i < 5; i++) for (const j of ['', '1', '2']) {
      const k = `${s}Finger${i}${j}`, next = j === '' ? '1' : '2'; if (!bones[k]) continue
      const d = (j === '2' ? pos(k).sub(pos(`${s}Finger${i}1`)) : pos(`${s}Finger${i}${next}`).sub(pos(k))).normalize(), ax = d.clone().cross(palm).normalize()
      const turn = qt().setFromAxisAngle(ax, i === 0 ? [.25, .5, .5][+j] ?? .3 : [1.15, 1.45, .95][+j] ?? 1.1)
      // World-space turn at rest, expressed on the bone itself.
      const parentQ = bones[k].parent.getWorldQuaternion(qt()); rest[k].fist = parentQ.clone().invert().multiply(turn).multiply(parentQ).multiply(rest[k].l)
    }
  }
  return { bones, rest, list }
}
// ---- Motion capture, plus the fighting on top --------------------------------
// The capture says how far each bone has turned from rest. Legs, hips and breathing come
// from it; punches, throws, blocks and knocks are springs layered over the upper body.
const MOVES = moves.people.map(p => Object.fromEntries(Object.entries(p).map(([k, c]) => {
  const un = b => { const u = Uint8Array.from(atob(b), x => x.charCodeAt(0)); return new Int16Array(u.buffer) }
  return [k, { ...c, q: un(c.q), h: un(c.h) }]
})))
const BONES = moves.bones, B = Object.fromEntries(BONES.map((b, i) => [b, i])), LEGS = ['Thigh', 'Calf', 'Foot', 'Toe0']
const track = () => ({ q: BONES.map(() => new T.Quaternion()), h: new T.Vector3() })
const qa = new T.Quaternion(), qb = new T.Quaternion(), qx = new T.Quaternion(), ex = new T.Euler(0, 0, 0, 'YXZ'), AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0)
const about3 = (x, y = 0, z = 0) => new T.Quaternion().setFromEuler(ex.set(x, y, z))
const smooth = x => { x = lim(x, 0, 1); return x * x * (3 - 2 * x) }
/** Read a clip at `u` turns into `out`, weighted `w` over what is there. */
function play(clip, u, out, w) {
  if (w <= .001) return
  const f = (u - Math.floor(u)) * clip.n, i = Math.floor(f) % clip.n, k = (i + 1) % clip.n, r = f - Math.floor(f), Z = 32767
  for (let b = 0; b < BONES.length; b++) { const p = (i * BONES.length + b) * 4, q = (k * BONES.length + b) * 4; qa.set(clip.q[p] / Z, clip.q[p + 1] / Z, clip.q[p + 2] / Z, clip.q[p + 3] / Z).normalize(); qb.set(clip.q[q] / Z, clip.q[q + 1] / Z, clip.q[q + 2] / Z, clip.q[q + 3] / Z).normalize(); out.q[b].slerp(qa.slerp(qb, r), w) }
  for (const [n, c] of ['x', 'y', 'z'].entries()) out.h[c] = mix(out.h[c], mix(clip.h[i * 3 + n], clip.h[k * 3 + n], r) / Z, w)
}
/** A few numbers on springs, so nothing starts or stops dead. */
class Spring {
  constructor(v) { this.x = [...v]; this.v = v.map(() => 0) }
  to(target, k, dt, damp = 1) { const c = 2 * Math.sqrt(k) * damp, n = Math.max(1, Math.ceil(dt * Math.sqrt(k) * 4)), h = dt / n; for (let s = 0; s < n; s++) for (let i = 0; i < target.length; i++) { this.v[i] += (k * (target[i] - this.x[i]) - c * this.v[i]) * h; this.x[i] += this.v[i] * h } return this.x }
}
function person(n) {
  // Hinges for the upper body only; nothing drawn.
  const g = new T.Group(), j = { g, n }, joint = (p, x, y, z) => { const o = new T.Group(); o.position.set(x, y, z); p.add(o); return o }
  j.chest = joint(g, 0, 1.3, 0); j.head = joint(j.chest, 0, .3, 0)
  const arm = s => { const sh = joint(j.chest, s * .2, .1, 0), el = joint(sh, 0, -.27, 0); return { sh, el, ha: null } }
  j.R = arm(-1); j.L = arm(1); j.mouth = new T.Group(); j.plaster = new T.Group(); j.shiner = new T.Group()
  const body = X.clone(AV[n].scene); dress(body); const st = study(body); body.scale.multiplyScalar(TALL); g.add(body); body.visible = true
  j.R.ha = new T.Group(); g.add(j.R.ha); j.now = track(); j.over = track()
  Object.assign(j, { gait: 0, turnTo: 0, clock: n * 3.7, open: 0, dizzy: 0, joy: 0, air: 0, down: 0, health: 100, body: new Spring([0, 0, 0]), nod: new Spring([0, 0, 0]), hipS: new Spring([0, 0, 0]), Rs: new Spring([-.9, 0, -.2, -2]), Ls: new Spring([-1, 0, .16, -1.9]) })
  const hipL = st.bones.Pelvis.position.clone(), pq = st.bones.Pelvis.parent.getWorldQuaternion(qt()), want = {}, world = {}, gi = qt(), a = qt(), d = v3(), nx = v3()
  for (const b of BONES) want[b] = qt()
  const unit = st.bones.Pelvis.parent.getWorldScale(v3()).x / TALL, rel = o => gi.clone().multiply(o.getWorldQuaternion(a))
  /** Put the real skeleton where the capture (turns in j.now) and the arm hinges say. */
  j.fit = arms => {
    const R = st.rest, D = j.now.q; g.updateMatrixWorld(true); g.getWorldQuaternion(gi).invert()
    for (const [i, b] of BONES.entries()) want[b].copy(D[i]).multiply(R[b].q)
    for (const [s, m] of [['R', j.R], ['L', j.L]]) for (const [k, o] of [['UpperArm', m.sh], ['Forearm', m.el]]) { const q = rel(o); d.set(0, -1, 0).applyQuaternion(q); nx.set(-1, 0, 0).applyQuaternion(q); want[s + k].slerp(frameOf(d, nx).multiply(qa.copy(R[s + k].f).invert()).multiply(R[s + k].q), arms) }
    st.bones.Pelvis.position.copy(hipL).add(d.copy(j.now.h).applyQuaternion(qa.copy(pq).invert()).multiplyScalar(1 / unit))
    for (const [k, b] of st.list) {
      const up = world[b.parent.uuid] || (world[b.parent.uuid] = b.parent.isBone ? qt() : pq.clone()), w = world[b.uuid] ??= qt()
      if (want[k] && !(k.endsWith('Hand') && arms > .5)) { b.quaternion.copy(up).invert().multiply(want[k]); w.copy(want[k]) } else { if (R[k].fist) b.quaternion.copy(R[k].fist).slerp(R[k].l, j.open); else if (k.endsWith('Hand')) b.quaternion.copy(R[k].l); w.copy(up).multiply(b.quaternion) }
    }
    // The mouth, from how loud they are shouting.
    if (st.bones.MJaw && j.jaw > .01) { const b = st.bones.MJaw, up = world[b.parent.uuid] ?? pq; b.quaternion.copy(up).invert().multiply(qx.setFromAxisAngle(AX, j.jaw * .42)).multiply(up).multiply(R.MJaw.l) }
    // Where a held thing sits: the middle of the right fist, turned like the forearm.
    g.updateMatrixWorld(true); const f1 = st.bones.RFinger2.getWorldPosition(v3()), h = st.bones.RHand.getWorldPosition(v3())
    j.R.ha.position.copy(g.worldToLocal(h.lerp(f1, .75))); j.R.ha.quaternion.copy(rel(j.R.el))
  }
  j.st = st; return j
}
/** Pose a person from the state Blood keeps for them. */
function pose(j, s, t, dt) {
  const C = MOVES[j.n], D = j.now, q = D.q, ko = mode !== 'menu' && phase() === 1 ? koAt : 0, k = 1 - Math.exp(-dt * 9)
  j.g.visible = true; j.clock += dt
  // Which way are they moving, compared with where they face?
  let away = 0, back = 1, speed = s.speed
  if (speed > .15 && mode !== 'menu') { const f = j.g.rotation.y, vx = who(1, 'vx'), vz = who(1, 'vz'); away = Math.atan2(vx * Math.cos(f) - vz * Math.sin(f), vx * Math.sin(f) + vz * Math.cos(f)); if (Math.abs(away) > 1.85) { away -= Math.sign(away) * Math.PI; back = -1 } away = lim(away, -1.25, 1.25) } else speed = 0
  j.turnTo = mix(j.turnTo, away, k)
  j.pace = mix(j.pace ?? 0, speed, 1 - Math.exp(-dt * 14)); const going = smooth(j.pace / .8), running = smooth((j.pace - 1.7) / 1.3)
  j.gait += back * dt * speed / (mix(C.walk.travel, C.run.travel, running) * TALL)
  j.dizzy = mix(j.dizzy, s.stun > 0 && !ko ? .7 : 0, k); j.joy = mix(j.joy, s.cheer ? 1 : 0, k * .6); j.air = mix(j.air, s.ground || ko ? 0 : 1, 1 - Math.exp(-dt * 14)); j.open = mix(j.open, ko || s.cheer ? .75 : 0, k)
  // Legs, hips and breathing.
  const turn = c => j.clock * c.fps / c.n
  play(C.idle, turn(C.idle), D, 1); play(C.dizzy, turn(C.dizzy), D, j.dizzy)
  if (going > .001) { const m = j.over; play(C.walk, j.gait, m, 1); play(C.run, j.gait, m, running); for (let i = 0; i < q.length; i++) q[i].slerp(m.q[i], going); D.h.lerp(m.h, going) }
  play(C.cheer, turn(C.cheer), D, j.joy)
  const still = (1 - going) * (1 - j.air) * (1 - j.joy) * (1 - j.dizzy) * (ko ? 0 : 1), bend = (b, x) => q[B[b]].premultiply(qx.setFromAxisAngle(AX, x))
  // A fighter's stance: left foot forward, knees soft, back heel up.
  if (still > .001) { bend('LThigh', -.40 * still); bend('LCalf', .12 * still); bend('RThigh', .06 * still); bend('RCalf', .58 * still); bend('RFoot', .34 * still); D.h.y -= .045 * still; D.h.z += .02 * still }
  if (j.air > .001) { bend('LThigh', -.95 * j.air); bend('LCalf', .35 * j.air); bend('LFoot', .4 * j.air); bend('RThigh', -.25 * j.air); bend('RCalf', .95 * j.air); bend('RFoot', .8 * j.air) }
  // Being hit shoves the chest and whips the head.
  if (s.health < j.health - .5) { const hit = Math.min(1, .35 + (j.health - s.health) / 22), side = Math.random() < .5 ? -1 : 1; j.body.v[0] -= 7 * hit; j.body.v[1] += side * 5 * hit; j.nod.v[0] -= 11 * hit; j.nod.v[2] += side * 6 * hit; j.hipS.v[2] -= .9 * hit }
  j.health = s.health
  // Upper body: where the arms and chest want to be.
  let R = [-.85, 0, -.16, -2.05], L = [-1.05, 0, .14, -1.85], chest = [.10 + running * .06, .22 * still, 0], K = 130, damp = .85, hips = [0, 0, 0]
  if (s.held) R = [-.75, 0, -.42, -1.95]
  if (going > .4 && !s.held && !s.charge && !s.guard) { const w = Math.sin(j.gait * Math.PI * 2) * .28 * going; R[0] += w; L[0] -= w }
  if (s.charge > 0) { const c = smooth(s.charge); R = [mix(-1.5, -2.75, c), 0, mix(-.6, -.78, c), mix(-1.9, -1.55, c)]; L = [mix(-1.2, -1.5, c), 0, .06, mix(-1.2, -.18, c)]; chest = [mix(.05, -.14, c), mix(0, -.62, c), 0]; hips[2] = -.05 * c; K = 170 }
  if (s.swing < .42) {
    const w = s.swing; K = 1100; damp = .8
    if (s.threw) { if (w < .09) { R = [-1.95, 0, -.08, -.12]; chest = [.24, .5, 0] } else { R = [-.35, 0, .55, -.35]; chest = [.40, .72, .06]; K = w < .24 ? 420 : 160 } L = [-.35, 0, .25, -1.5]; hips[2] = .10 }
    else { const right = s.side < 0, out = w < .13, P = out ? [-1.60, 0, right ? .13 : -.13, -.05] : null; if (right) { if (P) R = P } else if (P) L = P; chest = [out ? .20 : .1, (right ? .55 : -.45) * (out ? 1 : .2), 0]; hips[2] = out ? .09 : 0; if (!out) K = 260 }
  }
  if (s.guard) { R = [-1.42, 0, .34, -2.05]; L = [-1.42, 0, -.34, -2.05]; chest = [.24, 0, 0]; hips[1] = -.03; K = 420 }
  if (s.stun > 0 && !ko) { chest = [-.10, 0, Math.sin(t * 5) * .10]; K = 60; damp = .5 }
  if (ko) { R = [-2.3, 0, -.95, -.55]; L = [-1.9, 0, 1.15, -.75]; chest = [-.12, 0, .06]; K = ko < .5 ? 45 : 90; damp = .6 }
  const Ra = j.Rs.to(R, K, dt, damp), La = j.Ls.to(L, K, dt, damp), c = j.body.to(chest, Math.min(K, 260), dt, Math.min(damp, .7)), h = j.nod.to([ko ? -.25 : -.04, 0, ko ? .35 : 0], 120, dt, .5), hp = j.hipS.to(hips, 160, dt, .8)
  D.h.x += hp[0]; D.h.y += hp[1]; D.h.z += hp[2]
  // Collapse: the knees go first, then the body tips back and lands.
  let tip = 0
  if (ko) {
    const buckle = smooth(ko / .4) * (1 - .6 * smooth((ko - .5) / .4)), f = lim((ko - .12) / .68, 0, 1); tip = 1.53 * f * f; if (f >= 1) { const l = ko - .8; tip -= .07 * Math.abs(Math.sin(l * 13)) * Math.exp(-l * 7); if (!j.down) { j.down = 1; thump(1); j.nod.v[0] += 5; shake = Math.max(shake, .35) } }
    bend('LThigh', -.75 * buckle); bend('LCalf', .75 * buckle); bend('RThigh', -.55 * buckle); bend('RCalf', .85 * buckle); D.h.y -= .16 * buckle; if (f >= 1) { bend('LThigh', -.10); bend('RFoot', .5); bend('LFoot', .45) } else { bend('RFoot', .5 * f); bend('LFoot', .45 * f) }
    // Do not fall through a wall: slide forward by however much is missing.
    const y = j.g.rotation.y, bx = -Math.sin(y), bz = -Math.cos(y), px = who(1, 'x'), pz = who(1, 'z'), e = smooth(f); j.g.position.x = px + (lim(px + bx * 1.75, -5.85, 5.85) - px - bx * 1.75) * e; j.g.position.z = pz + (lim(pz + bz * 1.75, -4.35, 4.35) - pz - bz * 1.75) * e
    j.g.position.y = who(1, 'y') + .13 * smooth(f * 1.2)
  } else j.down = 0
  j.g.rotation.x = -tip; j.g.rotation.order = 'YXZ'
  // Hips and legs point where they walk; the chest stays on you.
  const yaw0 = j.turnTo * going; if (Math.abs(yaw0) > .001) { const spin3 = (b, x) => q[B[b]].premultiply(qx.setFromAxisAngle(AY, x)); for (const b of LEGS) { spin3('L' + b, yaw0); spin3('R' + b, yaw0) } spin3('Pelvis', yaw0 * .8); spin3('Spine', yaw0 * .5); spin3('Spine1', yaw0 * .2) }
  const free = 1 - Math.max(j.joy, j.dizzy * .6), lean = about3(c[0], c[1], c[2]), part = f => new T.Quaternion().slerp(lean, f)
  for (const [b, f] of [['Pelvis', .12], ['Spine', .35], ['Spine1', .7], ['Spine2', 1]]) q[B[b]].slerp(qa.identity(), .35 * free * (b === 'Pelvis' ? 0 : 1)).premultiply(part(f * free))
  // The eyes stay on the target however the chest twists.
  q[B.Neck].slerp(qa.identity(), .5 * free).premultiply(part(.45 * free)); q[B.Head].slerp(qa.identity(), .6 * free).premultiply(about3(h[0] + c[0] * .15 * free, h[1] + c[1] * .1 * free, h[2]))
  j.chest.quaternion.copy(q[B.Spine2]); j.head.quaternion.identity()
  j.R.sh.rotation.set(Ra[0], Ra[1], Ra[2]); j.R.el.rotation.set(Math.min(0, Ra[3]), 0, 0); j.L.sh.rotation.set(La[0], La[1], La[2]); j.L.el.rotation.set(Math.min(0, La[3]), 0, 0)
  // Shoulders rise with the arm.
  for (const [S, a, w] of [['R', Ra, 1], ['L', La, -1]]) { const up = lim((-a[0] - 1.1) * .22, 0, .38) * free; q[B[S + 'Clavicle']].slerp(q[B.Spine2], free).multiply(about3(0, w * up * .5, -w * up)) }
  j.fit(free)
}

const near = new T.Scene(); { const l = new T.DirectionalLight(0xfff0dc, 1.7); l.position.set(-1.2, 3, 1.4); near.add(l) }
/** Your own arm: the same avatar's forearm and fist, cut out and laid along -z. */
function ownArm(n, side) {
  const s = side > 0 ? 'R' : 'L', body = X.clone(AV[n].scene), st = study(body), R = st.rest, g = new T.Group()
  for (const [k, b] of st.list) if (R[k].fist && k[0] === s) b.quaternion.copy(R[k].fist)
  // Straighten the elbow, so the upper arm carries on out of view.
  { const u = st.bones[s + 'Forearm'], q = R[s + 'UpperArm'].f.clone().multiply(R[s + 'Forearm'].f.clone().invert()).multiply(R[s + 'Forearm'].q); u.quaternion.copy(st.bones[s + 'UpperArm'].getWorldQuaternion(qt()).invert().multiply(q)) }
  body.updateMatrixWorld(true)
  const at = k => st.bones[k].getWorldPosition(v3()), h = at(s + 'Hand'), fore = h.clone().sub(at(s + 'Forearm')).normalize()
  const bend = st.bones[s + 'Hand'].getWorldQuaternion(qt()).multiply(R[s + 'Hand'].q.clone().invert()), up = R[s + 'palm'].clone().applyQuaternion(bend).negate(), z = fore.clone().negate(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x)
  const into = new T.Matrix4().makeBasis(x, y, z).setPosition(h.addScaledVector(fore, .0)).invert()
  body.traverse(o => {
    if (!o.isSkinnedMesh) return
    o.skeleton.update(); const keep = new Set(o.skeleton.bones.map((b, i) => { const k = b.name.replace(/^Bip01_?/, '').replace(/[ _]/g, ''); return new RegExp(`^${s}(UpperArm|Forearm|Hand|Finger)`).test(k) ? i : -1 }))
    const G = o.geometry, ix = G.index.array, si = G.attributes.skinIndex, sw = G.attributes.skinWeight, on = i => { let w = 0; for (let k = 0; k < 4; k++) if (keep.has(si.getComponent(i, k))) w += sw.getComponent(i, k); return w > .6 }
    const map = new Map(), P = [], U = [], I = [], p = v3()
    for (let t = 0; t < ix.length; t += 3) { const tri = [ix[t], ix[t + 1], ix[t + 2]]; if (!tri.every(on)) continue; for (const i of tri) { if (!map.has(i)) { map.set(i, P.length / 3); p.fromBufferAttribute(G.attributes.position, i); o.applyBoneTransform(i, p); p.applyMatrix4(o.matrixWorld).applyMatrix4(into); P.push(p.x, p.y, p.z); U.push(G.attributes.uv.getX(i), G.attributes.uv.getY(i)) } I.push(map.get(i)) } }
    if (!I.length) return
    const N = new T.BufferGeometry(); N.setAttribute('position', new T.Float32BufferAttribute(P, 3)); N.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); N.setIndex(I); N.computeVertexNormals()
    const m = o.material.clone(); m.side = 2; m.roughness = .6; m.vertexColors = false; g.add(new T.Mesh(N, m))
  })
  near.add(g); return g
}
