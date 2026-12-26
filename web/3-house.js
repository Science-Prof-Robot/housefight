// ---- The house ---------------------------------------------------------------
const scene = new T.Scene(); scene.background = new T.Color(0xf2c9a8)
const solids = []
for (let i = 0; blood.hf_solid(i, at.box, 6); i++) { look(); solids.push([...f32.subarray(at.box / 4, at.box / 4 + 6)]) }

function buildHouse() {
  const H = 3, wood = paint(512, 512, (c, w) => {
    for (let r = 0; r < 8; r++) for (let k = -1; k < 3; k++) {
      const x = k * 256 + (r % 2) * 128, y = r * 64
      c.fillStyle = `hsl(${rnd(27, 23)} ${rnd(52, 44)}% ${rnd(50, 42)}%)`; c.fillRect(x, y, 256, 64)
      c.strokeStyle = 'rgba(70,30,10,.16)'; for (let g = 0; g < 7; g++) { const gy = y + rnd(62, 2); c.beginPath(); c.moveTo(x, gy); c.bezierCurveTo(x + 80, gy + rnd(5, -5), x + 170, gy + rnd(5, -5), x + 256, gy); c.stroke() }
      c.strokeStyle = 'rgba(50,20,8,.55)'; c.lineWidth = 2; c.strokeRect(x, y, 256, 64); c.lineWidth = 1
    }
  }, 5, 4)
  const floor = mesh(new T.PlaneGeometry(12, 9), new T.MeshStandardMaterial({ map: wood, roughness: .55 }), 0, 0, 0, scene); floor.rotation.x = -Math.PI / 2
  const ceil = mesh(new T.PlaneGeometry(12, 9), mat(0xfff4dc), 0, H, 0, scene); ceil.rotation.x = Math.PI / 2; ceil.castShadow = false

  const paper = paint(256, 256, (c, w) => {
    c.fillStyle = '#df7f63'; c.fillRect(0, 0, w, w); c.fillStyle = '#e58c70'; for (let i = 0; i < 4; i++) c.fillRect(i * 64, 0, 32, w)
    c.fillStyle = '#f6c08f'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + 48, y = j * 64 + (i % 2) * 32 + 16; c.beginPath(); for (let k = 0; k < 4; k++) c.ellipse(x + Math.cos(k * 1.571) * 6, y + Math.sin(k * 1.571) * 6, 5, 5, 0, 0, 7); c.fill() }
  }, 1, 1)
  const wall = (w, x, z, ry) => {
    const t = paper.clone(); t.repeat.set(w / 1.6, H / 1.6)
    const m = mesh(new T.PlaneGeometry(w, H), new T.MeshStandardMaterial({ map: t, roughness: .95 }), x, H / 2, z, scene); m.rotation.y = ry; m.castShadow = false
    const s = mesh(rbox(w, .9, .03, .008), mat(0xfff4dc), x, .45, z, scene); s.rotation.y = ry
    const r = mesh(rbox(w, .06, .07, .015), mat(0xffffff), x, .92, z, scene); r.rotation.y = ry
    const b = mesh(rbox(w, .14, .06, .015), mat(0xffffff), x, .07, z, scene); b.rotation.y = ry
    const p = mesh(rbox(w, .09, .09, .03), mat(0xffffff), x, H - .045, z, scene); p.rotation.y = ry
  }
  wall(12, 0, -4.5, 0); wall(12, 0, 4.5, Math.PI); wall(9, -6, 0, Math.PI / 2); wall(9, 6, 0, -Math.PI / 2)

  // Kitchen tiles.
  const tile = paint(128, 128, (c, w) => { c.fillStyle = '#d9e4f2'; c.fillRect(0, 0, w, w); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#ffffff' : '#2f55b5'; c.fillRect(i * 64 + 3, j * 64 + 3, 58, 58) } })
  const tiles = (w, h, x, y, z, ry) => { const t = tile.clone(); t.repeat.set(w / .4, h / .4); const m = mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .2 }), x, y, z, scene); m.rotation.y = ry; m.castShadow = false }
  tiles(2.9, .8, 3.3, 1.35, -4.46, 0); tiles(4.9, .4, 5.96, 1.15, 0, -Math.PI / 2)

  const put = (i, m, r) => { const [x, z, hx, hz, a, b] = solids[i]; return mesh(rbox(hx * 2, b - a, hz * 2, r), m, x, (a + b) / 2, z, scene) }
  // Sofa.
  const must = mat(0xf0a81f, { roughness: .95 }), must2 = mat(0xf7ba3e, { roughness: .95 })
  { const [x, z, hx, hz, , y] = solids[0]
    mesh(rbox(hx * 2, .26, hz * 2, .05), must, x, .2, z, scene)
    for (const s of [-1, 1]) { mesh(rbox(1, .18, hz - .02, .07), must2, x + .05, y - .09, z + s * hz / 2, scene); mesh(tube(.03, .02, .1), 0x5a3420, x + .4, .05, z + s * 1.05, scene); mesh(rbox(.26, .55, hz - .06, .1), must2, x - .48, .7, z + s * hz / 2, scene) } }
  // Coffee table and rug.
  const rug = paint(256, 384, (c, w, h) => { c.fillStyle = '#23408e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff4dc'; c.lineWidth = 8; c.strokeRect(14, 14, w - 28, h - 28); for (let i = 0; i < 5; i++) { c.fillStyle = ['#e5383b', '#f7b32b', '#fff4dc'][i % 3]; const s = 116 - i * 24; c.beginPath(); c.moveTo(w / 2, h / 2 - s * 1.4); c.lineTo(w / 2 + s * .9, h / 2); c.lineTo(w / 2, h / 2 + s * 1.4); c.lineTo(w / 2 - s * .9, h / 2); c.fill() } })
  const rugM = mesh(new T.PlaneGeometry(2.6, 3.7), new T.MeshStandardMaterial({ map: rug, roughness: 1 }), -3.3, .008, 0, scene); rugM.rotation.x = -Math.PI / 2; rugM.castShadow = false
  const oak = mat(0x8a5230, { roughness: .5 }), dark = mat(0x5a3420, { roughness: .6 })
  const table = (i, leg) => { const [x, z, hx, hz, a] = solids[i]; put(i, oak, .02); for (const p of [-1, 1]) for (const q of [-1, 1]) mesh(tube(leg, leg * .7, a), dark, x + p * (hx - .08), a / 2, z + q * (hz - .08), scene) }
  table(2, .03); table(7, .045); table(8, .02); table(9, .02)
  // Television and its unit.
  const cab = (i, m, n, axis = 'x', face = 1) => { const [x, z, hx, hz, a, b] = solids[i]; put(i, m, .015); for (let k = 0; k < n; k++) { const L = (axis === 'x' ? hx : hz) * 2 / n, o = -(axis === 'x' ? hx : hz) + L * (k + .5), d = axis === 'x' ? [L - .04, b - a - .12, .03] : [.03, b - a - .12, L - .04]; mesh(rbox(...d, .01), m, x + (axis === 'x' ? o : face * hx), (a + b) / 2 - .01, z + (axis === 'x' ? face * hz : o), scene); mesh(ball(.018, 10), mat(0xe8c25a, steel), x + (axis === 'x' ? o + L * .36 : face * (hx + .03)), b - .22, z + (axis === 'x' ? face * (hz + .03) : o + L * .36), scene) } }
  cab(3, oak, 3)
  mesh(rbox(1.7, .98, .06, .02), 0x17171b, -3.4, 1.55, -4.44, scene)
  const tv = paint(320, 180, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5ec3e8'); g.addColorStop(.6, '#ffd7a0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#f7b32b'; c.beginPath(); c.arc(230, 90, 30, 0, 7); c.fill(); c.fillStyle = '#3f9b4f'; c.beginPath(); c.ellipse(90, 190, 190, 60, 0, 0, 7); c.fill(); c.fillStyle = '#2c7a3d'; c.beginPath(); c.ellipse(280, 200, 170, 60, 0, 0, 7); c.fill() })
  mesh(new T.PlaneGeometry(1.6, .88), new T.MeshBasicMaterial({ map: tv }), -3.4, 1.55, -4.405, scene).castShadow = false
  // Bookcase.
  { const [x, z, hx, hz, , y] = solids[4]; mesh(rbox(hx * 2, y, .04, .01), dark, x, y / 2, z + hz - .03, scene); for (const h of [.03, .48, y - .03]) mesh(rbox(hx * 2, .05, hz * 2, .01), oak, x, h, z, scene); for (const s of [-1, 0, 1]) mesh(rbox(.05, y, hz * 2, .01), oak, x + s * (hx - .025), y / 2, z, scene)
    for (const h of [.06, .51]) for (let q = -hx + .1; q < hx - .12;) { const w = rnd(.06, .03), t = rnd(.36, .24); if (Math.abs(q) > .06) mesh(rbox(w, t, .26, .006), mat([0xc8553d, 0x23408e, 0xf7b32b, 0x7b2d5b, 0xfff4dc, 0x2a9d8f][rnd(6) | 0]), x + q, h + t / 2, z + .02, scene); q += w + .006 } }
  // Kitchen.
  const navy = mat(0x23408e, { roughness: .5 }), top = mat(0xf4eee2, { roughness: .25 })
  cab(5, navy, 6, 'z', -1); cab(10, navy, 4); cab(13, oak, 3, 'x', -1)
  for (const i of [5, 10]) { const [x, z, hx, hz, , y] = solids[i]; mesh(rbox(hx * 2 + .04, .05, hz * 2 + .04, .012), top, x, y - .022, z, scene) }
  mesh(rbox(.66, .012, .5, .004), mat(0x1b1b1f, { roughness: .15 }), 3.05, .925, -4.12, scene); for (const [x, z] of [[2.7, -4.1], [3.4, -4.1]]) mesh(ring(.1, .006), mat(0xff5a36, { emissive: 0xff2a10 }), x, .934, z, scene).rotation.x = Math.PI / 2
  mesh(rbox(.42, .02, .62, .008), mat(0x9aa3ad, steel), 5.62, .922, -.0 + .45, scene); { const t = mesh(ring(.09, .014, Math.PI), mat(0xc9ced6, steel), 5.78, 1.08, .45, scene); mesh(tube(.014, .014, .18), mat(0xc9ced6, steel), 5.87, 1, .45, scene) }
  { const [x, z, hx, hz, , y] = solids[6], cream = mat(0xe5383b, { roughness: .3 }); mesh(rbox(hx * 2, y, hz * 2, .08), cream, x, y / 2, z, scene); mesh(rbox(.015, .012, hz * 1.9, .004), 0x7a1518, x - hx, 1.25, z, scene); for (const h of [1.5, .95]) mesh(rbox(.03, .3, .03, .012), mat(0xe8e8ee, steel), x - hx - .03, h, z - .3, scene) }
  for (const i of [11, 12]) put(i, oak, .03)
  // Windows, with daylight behind them.
  const sky = paint(256, 256, (c, w) => { const g = c.createLinearGradient(0, 0, 0, w); g.addColorStop(0, '#8fd3f4'); g.addColorStop(1, '#fff3cf'); c.fillStyle = g; c.fillRect(0, 0, w, w); c.fillStyle = '#fff'; for (const [x, y, r] of [[60, 80, 22], [88, 72, 28], [116, 84, 20], [190, 130, 18], [212, 124, 24]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() } c.fillStyle = '#4fae5f'; c.beginPath(); c.ellipse(80, 262, 150, 50, 0, 0, 7); c.fill() })
  const pane = (x, y, z, w, h, ry) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: sky }), 0, 0, .02, g).castShadow = false; const f = mat(0xffffff); for (const s of [-1, 1]) { mesh(rbox(.08, h + .16, .08, .015), f, s * w / 2, 0, .03, g); mesh(rbox(w + .16, .08, .08, .015), f, 0, s * h / 2, .03, g); for (let k = 0; k < 4; k++) mesh(pill(.055, h + .2), mat(0xf7b32b, { roughness: 1 }), s * (w / 2 + .12 + k * .085), -.05, .07, g) } mesh(rbox(.04, h, .05, .01), f, 0, 0, .03, g); mesh(rbox(w, .04, .05, .01), f, 0, 0, .03, g); const rod = mesh(tube(.018, .018, w + 1), mat(0xe8c25a, steel), 0, h / 2 + .13, .08, g); rod.rotation.z = Math.PI / 2 }
  pane(5.98, 1.95, 0, 1.7, 1.1, -Math.PI / 2); pane(-5.98, 1.85, 2.9, 1.2, 1.2, Math.PI / 2)
  // Pictures and a door.
  const art = (x, y, z, w, h, ry, draw) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); mesh(rbox(w + .1, h + .1, .04, .012), dark, 0, 0, .02, g); mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: paint(200, 200 * h / w | 0, draw), roughness: .8 }), 0, 0, .045, g).castShadow = false }
  art(-5.98, 1.75, -.55, .7, .9, Math.PI / 2, (c, w, h) => { c.fillStyle = '#fff4dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#e5383b'; c.beginPath(); c.arc(w / 2, h * .4, 56, 0, 7); c.fill(); c.fillStyle = '#23408e'; c.fillRect(0, h * .62, w, h) })
  art(-5.98, 1.75, .55, .7, .9, Math.PI / 2, (c, w, h) => { c.fillStyle = '#2a9d8f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff4dc'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(w / 2 + Math.sin(i * 1.9) * 40, h * (.2 + i * .15), 34, 14, i, 0, 7); c.fill() } })
  art(-3.6, 1.85, 4.48, 1.4, .8, Math.PI, (c, w, h) => { c.fillStyle = '#f7b32b'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1a2e'; c.beginPath(); c.ellipse(98, 72, 42, 26, 0, 0, 7); c.fill(); c.beginPath(); c.arc(140, 50, 18, 0, 7); c.fill(); c.beginPath(); c.moveTo(127, 42); c.lineTo(130, 20); c.lineTo(142, 34); c.lineTo(154, 20); c.lineTo(156, 44); c.fill(); c.lineWidth = 9; c.strokeStyle = '#2a1a2e'; c.beginPath(); c.moveTo(60, 74); c.quadraticCurveTo(26, 60, 36, 28); c.stroke(); c.fillRect(74, 86, 9, 24); c.fillRect(118, 86, 9, 24) })
  art(1, 1.8, -4.48, .8, .8, 0, (c, w, h) => { c.fillStyle = '#fff4dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#d62839'; c.beginPath(); c.ellipse(100, 115, 52, 48, 0, 0, 7); c.fill(); c.fillStyle = '#3f9b4f'; c.beginPath(); c.ellipse(122, 56, 28, 11, -.5, 0, 7); c.fill(); c.fillRect(97, 46, 7, 28) })
  { const g = new T.Group(); g.position.set(-.6, 0, 4.47); g.rotation.y = Math.PI; scene.add(g); mesh(rbox(1.1, 2.16, .06, .015), mat(0xffffff), 0, 1.08, 0, g); mesh(rbox(.92, 2.04, .08, .015), mat(0x2a9d8f), 0, 1.02, .01, g); for (const y of [.55, 1.45]) mesh(rbox(.62, .72, .03, .012), mat(0x34b3a4), 0, y, .05, g); mesh(ball(.035), mat(0xe8c25a, steel), .37, 1, .09, g) }
  // Lamp over the table.
  { mesh(tube(.008, .008, .55), 0x1b1b1f, 1.4, H - .27, 0, scene); mesh(lathe([[.03, .22], [.06, .2], [.27, 0], [.26, 0], [.05, .185]]), mat(0xe5383b, { side: 2, roughness: .35 }), 1.4, 2.25, 0, scene).castShadow = false; mesh(ball(.06), new T.MeshBasicMaterial({ color: 0xfff2c2 }), 1.4, 2.29, 0, scene).castShadow = false }
}
buildHouse()
scene.add(new T.HemisphereLight(0xfff3df, 0xd9a284, 2.5))
const sun = new T.DirectionalLight(0xffe6bd, 2.3); sun.position.set(3.5, 7.5, 3); sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -8; sun.shadow.camera.right = 8; sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8; sun.shadow.camera.far = 16; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03
scene.add(sun)
{ const l = new T.PointLight(0xffc27a, 5, 6, 1.6); l.position.set(1.4, 2.1, 0); scene.add(l) }
// The sun comes through the roof, so the roof must not cast.
scene.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry') o.castShadow = false })
