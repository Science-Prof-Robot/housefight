// ---- Camera look: contact shadows, bloom, film response ----------------------
sun.color.set(0xfff0dc)
// Quieter signals than the cartoon: a soft rim on what you can grab, a flash on the sight when you hit.
haloMat.side = T.FrontSide; haloMat.transparent = true; haloMat.blending = T.AdditiveBlending; haloMat.depthWrite = false; haloMat.polygonOffset = true; haloMat.polygonOffsetFactor = haloMat.polygonOffsetUnits = -2
haloMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vV;').replace('#include <project_vertex>', '#include <project_vertex>\nvN = normalize(normalMatrix * normal); vV = -mvPosition.xyz;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vV;').replace('#include <opaque_fragment>', 'outgoingLight = vec3(1., .86, .62) * (.012 + .42 * pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2));\n#include <opaque_fragment>')
}
stars.scale.setScalar(0)
bitMesh.geometry = new T.TetrahedronGeometry(.022); bitMesh.geometry.scale(1.3, .28, .9); bitMesh.material.roughness = .3
{ const shards = burst; burst = (x, y, z, c, n, sp, s) => { if (c !== 0xf7b32b) shards(x, y, z, c, n * 2, sp, s) } }
let flash = 0
shout = text => { flash = 1; $('cross').dataset.hit = /HEAD/.test(text) ? 'head' : /BLOCK|CAUGHT/.test(text) ? 'no' : 'hit' }
gl.toneMapping = T.AgXToneMapping; gl.toneMappingExposure = 1.9; gl.shadowMap.type = T.PCFSoftShadowMap
{ // Photograph the finished room once, for everything shiny and everything that moves.
  const hide = [bitMesh, stars, ...folk.map(j => j.g), ...things]; hide.forEach(o => o.visible = false)
  const box = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true }), eye6 = new T.CubeCamera(.1, 40, box); eye6.position.set(-.3, 1.5, 0)
  const tm = gl.toneMapping; gl.toneMapping = T.NoToneMapping; gl.autoClear = true; eye6.update(gl, scene); gl.toneMapping = tm; gl.autoClear = false
  const pm = new T.PMREMGenerator(gl); const env = pm.fromCubemap(box.texture).texture; scene.environment = near.environment = env; pm.dispose()
  hide.forEach(o => o.visible = true)
}
for (const m of mats.values()) { const c = m.color, l = (c.r + c.g + c.b) / 3; c.setRGB(mix(l, c.r, .8) * .82, mix(l, c.g, .8) * .82, mix(l, c.b, .8) * .82); m.emissiveIntensity *= .4; m.needsUpdate = true }
sharp = Math.min(sharp, 1.5); size(); const fullSharp = sharp
// Prepare every material now, so the first grab or smash does not stutter.
for (let i = 0; i < 18; i++) { haloFor(i); inHand(i).visible = false }
const target = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: 4 }), film = new X.EffectComposer(gl, target)
const first = new X.RenderPass(scene, cam), ao = new X.GTAOPass(scene, cam, 8, 8), mine = new X.RenderPass(near, handCam); mine.clear = false; mine.clearDepth = true
ao.blendIntensity = .8; ao.updateGtaoMaterial({ radius: .28, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples: 12, screenSpaceRadius: false })
{ const full = ao.setSize.bind(ao); ao.setSize = (w, h) => full(Math.ceil(w / 2), Math.ceil(h / 2)) }   // half size is plenty for soft contact shadows
const bloom = new X.UnrealBloomPass(new T.Vector2(8, 8), .16, .7, 1.1)
const grade = new X.ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float t; varying vec2 u; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); } void main() { vec2 d = u - .5; float r = dot(d, d); vec3 c = vec3(texture2D(tDiffuse, u - d * r * .006).r, texture2D(tDiffuse, u).g, texture2D(tDiffuse, u + d * r * .006).b); c = mix(c, c * c * (3. - 2. * c), .45); c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.12); c *= 1. - r * .4; c += (h(gl_FragCoord.xy) - .5) * .022; gl_FragColor = vec4(c, 1.); }' })
for (const p of [first, ao, mine, bloom, new X.OutputPass(), grade]) film.addPass(p)
paintFrame = () => {
  flash = Math.max(0, flash - .06); $('hitmark').style.opacity = flash
  const w = innerWidth || 800, h = innerHeight || 600, r = gl.getPixelRatio(), key = w + 'x' + h + '@' + r
  if (paintFrame.key !== key) { paintFrame.key = key; film.setPixelRatio(r); film.setSize(w, h) }
  { const left = sharp / fullSharp; ao.enabled = left > .7; bloom.enabled = left > .5 }   // give these up before the picture gets blurry
  // Something resting on a table must not shade the floor underneath it.
  things.forEach((g, i) => { const on = item(i, 'state') !== 0 || item(i, 'y') < .3; if (g.userData.shade !== on) { g.userData.shade = on; g.traverse(o => { if (o.isMesh) o.castShadow = on }) } })
  mine.enabled = mode !== 'menu' && phase() !== 2; grade.uniforms.t.value = performance.now() % 1000 / 100; film.render()
}
gl.compile(scene, cam); gl.compile(near, handCam)
say('')
