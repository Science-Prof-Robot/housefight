// ---- The realistic house -----------------------------------------------------
// Modelled and lit in Blender (blender/room.py). Its light is path-traced once and
// stored as a picture, so the browser only has to look it up.
const X = await import('./extras.min.js')
const scene = new T.Scene()
const loader = new X.GLTFLoader(), pics = new T.TextureLoader()
// Models travel as base64 text, because some hosts refuse .glb files.
const model = async n => { const r = await fetch(`assets/${n}.txt`); if (!r.ok) throw Error(`${n}: ${r.status}`); const b = atob((await r.text()).trim()), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return loader.parseAsync(a.buffer, '') }
const say = t => { $('load').textContent = t }
say('Loading the house…')
await X.MeshoptDecoder.ready; loader.setMeshoptDecoder(X.MeshoptDecoder)
const [moves, waresGlb, roomGlb, lightTex, maxGlb, miaGlb] = await Promise.all([fetch('assets/moves.json').then(r => r.json()), model('things'), model('room'), pics.loadAsync('assets/light.jpg'), model('max'), model('mia')])
waresGlb.scene.traverse(o => { if (/^k\d/.test(o.name) && !(o.parent?.name in wares)) wares[o.name] = o })
const pic = (n, color, rx = 1, ry = rx) => { const t = pics.load(`assets/${n}.jpg`); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (color) t.colorSpace = T.SRGBColorSpace; return t }
lightTex.flipY = false; lightTex.channel = 1; lightTex.colorSpace = T.SRGBColorSpace; lightTex.anisotropy = 4
const LIGHT = 4 * Math.PI   // the picture holds a quarter of the outgoing light

const SKIN = {
  floor: { map: pic('floor', 1, .55, .275), normalMap: pic('floor_n', 0, .55, .275), roughnessMap: pic('floor_r', 0, .55, .275), roughness: 1, n: .5 },
  oak: { map: pic('oak', 1, 1.5, .8), normalMap: pic('wood_n', 0, 1.5, .8), roughness: .48, n: .35 },
  walnut: { map: pic('walnut', 1, 1.5, .8), normalMap: pic('wood_n', 0, 1.5, .8), roughness: .42, n: .35 },
  wall: { color: [.78, .74, .67], normalMap: pic('wall_n', 0, .8), roughness: .88, n: .5 }, clay: { color: [.47, .225, .155], normalMap: pic('wall_n', 0, .8), roughness: .88, n: .6 },
  ceiling: { color: [.86, .85, .82], normalMap: pic('wall_n', 0, .8), roughness: .95, n: .3 }, trim: { color: [.84, .83, .80], roughness: .38 },
  navy: { color: [.035, .06, .13], roughness: .36 }, stone: { map: pic('stone', 1, .7), roughness: .16 }, tile: { map: pic('tile', 1, 3.3), normalMap: pic('tile_n', 0, 3.3), roughness: .1, n: .7 },
  steel: { color: [.62, .62, .61], metalness: 1, roughness: 1, roughnessMap: pic('steel_r', 0, 2) }, brass: { color: [.78, .56, .26], metalness: 1, roughness: .28 }, black: { color: [.012, .012, .014], roughness: .22 }, dark: { color: [.03, .03, .032], roughness: .4, metalness: .8 },
  linen: { color: [.74, .69, .60], normalMap: pic('linen_n', 0, 6), roughness: 1, n: .5, side: 2 }, rug: { map: pic('rug', 1), normalMap: pic('linen_n', 0, 60, 80), roughness: 1, n: .8 },
  shade: { color: [.75, .13, .08], roughness: .3, side: 2 }, bulb: { color: [1, .8, .55], emissive: [1, .74, .42], emissiveIntensity: 14 }, paper: { color: [.8, .76, .66], roughness: .9 }, screen: { color: [.01, .01, .013], roughness: .05 },
}
for (let i = 0; i < 4; i++) { const t = pic('art', 1, .25, 1); t.offset.x = i / 4; SKIN['art' + i] = { map: t, roughness: .8 } }
;[[.35, .08, .05], [.06, .11, .24], [.62, .42, .12], [.1, .2, .15], [.7, .66, .56], [.2, .07, .13]].forEach((c, i) => SKIN['book' + i] = { color: c, roughness: .65 })

/** Teach a material to use the baked light, room-shaped reflections and soft moving shadows. */
function baked(m) {
  m.lightMap = lightTex; m.lightMapIntensity = LIGHT; m.envMapIntensity = 1
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <project_vertex>', '#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.)).xyz;')
    // Moving things only dim the stored light; they never add any.
    const begin = T.ShaderChunk.lights_fragment_begin.replaceAll('directLight.color *= ( directLight.visible && receiveShadow )', 'moving *= ( directLight.visible && receiveShadow )').replace(/RE_Direct\( directLight[^;]*;/g, '')
    const maps = T.ShaderChunk.lights_fragment_maps.replace('irradiance += lightMapIrradiance;', 'irradiance += lightMapIrradiance * mix(.30, 1., moving); glow = clamp(dot(lightMapIrradiance, vec3(.33)) * .55, .12, 1.);').replace(/iblIrradiance \+= getIBLIrradiance\([^;]*;/, '').replace(/(radiance \+= getIBLRadiance\([^;]*;)/, '$1\nradiance *= glow;')
    // Reflections come from the walls of this room, not from infinitely far away.
    const env = T.ShaderChunk.envmap_physical_pars_fragment.replace(/reflectVec = inverseTransformDirection\( reflectVec, viewMatrix \);/, `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
      { vec3 a = (vec3(6., 3., 4.5) - vRoom) / reflectVec, b = (vec3(-6., 0., -4.5) - vRoom) / reflectVec, c = max(a, b); reflectVec = vRoom + reflectVec * max(.01, min(min(c.x, c.y), c.z)) - vec3(0., 1.5, 0.); }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom; float moving = 1., glow = 1.;').replace('#include <envmap_physical_pars_fragment>', env).replace('#include <lights_fragment_begin>', begin).replace('#include <lights_fragment_maps>', maps)
  }
  m.customProgramCacheKey = () => 'baked'
  return m
}
const roomMeshes = []
roomGlb.scene.traverse(o => {
  if (!o.isMesh) return
  const k = SKIN[o.material.name]; let m
  if (k) {
    const { color, emissive, n, ...rest } = k; m = new T.MeshStandardMaterial(rest)
    if (color) m.color.setRGB(...color); if (emissive) m.emissive.setRGB(...emissive); if (n) m.normalScale.setScalar(n)
  } else {
    // The sofa, plant and flowers bring their own pictures.
    const a = o.material; m = new T.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, metalnessMap: a.metalnessMap, color: a.color, roughness: a.roughness, metalness: a.metalness, side: a.side, alphaTest: a.alphaTest || (a.transparent && a.map ? .5 : 0) })
    if (/Glass/i.test(a.name)) { m.transparent = true; m.opacity = .28; m.roughness = .05; m.color.set(0xdfeee8); m.map = null }
  }
  m.name = o.material.name; o.material = m.name === 'bulb' || !o.geometry.attributes.uv1 ? m : baked(m); o.receiveShadow = true; o.castShadow = false; roomMeshes.push(o)
})
scene.add(roomGlb.scene)
// Overexposed daylight outside.
scene.background = new T.Color(.25, .23, .2)
{ const out = paint(256, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#dfeaf5'); g.addColorStop(.55, '#f6f3ea'); g.addColorStop(.62, '#a9b795'); g.addColorStop(1, '#6d8058'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(${rnd(120, 80)},${rnd(140, 105)},${rnd(90, 60)},.35)`; c.beginPath(); c.arc(rnd(w), rnd(92, 62), rnd(12, 4), 0, 7); c.fill() } })
  for (const s of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(16, 8), new T.MeshBasicMaterial({ map: out, color: new T.Color(3.2, 3.2, 3.2) })); p.position.set(s * 11, 2, s < 0 ? 3 : 0); p.rotation.y = -s * Math.PI / 2; scene.add(p) } }

// A soft overhead lamp that lights only what moves, and gives it a shadow.
const sun = new T.DirectionalLight(0xfff0dc, 1.5); sun.position.set(-2.2, 7.5, 1.6); sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6, bottom: -6, near: 1, far: 12 }); sun.shadow.radius = 5; sun.shadow.bias = -.0008; sun.shadow.normalBias = .015
scene.add(sun)
