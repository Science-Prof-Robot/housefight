// Squeeze every model: textures to WebP, geometry quantised and meshopt-compressed. Needs @gltf-transform/cli in $GT.
import { createRequire } from 'module'; import fs from 'fs'; import { pathToFileURL } from 'url'
const GT = process.env.GT || '/tmp/gt/node_modules', TH = process.env.TH || '/tmp/assets/th', need = createRequire(GT + '/x.js'), imp = n => import(pathToFileURL(need.resolve(n)))
const { NodeIO, Document } = await imp('@gltf-transform/core'), ext = await imp('@gltf-transform/extensions'), fn = await imp('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await imp('meshoptimizer'), sharp = (await imp('sharp')).default
await MeshoptEncoder.ready; await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ext.ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const finish = async (doc, out, max, q = 82) => {
  await doc.transform(fn.dedup({ propertyTypes: ['Accessor', 'Mesh', 'Texture'] }), fn.prune({ keepAttributes: true }), fn.weld(), fn.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [max, max], quality: q }), fn.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizeTexcoord: 15, quantizePosition: 15 }))
  await io.write(out, doc); console.log(out, (fs.statSync(out).size / 1e6).toFixed(2) + ' MB')
}
const only = process.argv[2]
if (!only || only === 'things') {
  const doc = new Document(); const root = doc.createScene()
  for (const f of fs.readdirSync(TH).filter(f => f.endsWith('.glb'))) {
    const k = f.slice(0, -4), d = await io.read(`${TH}/${f}`), tex = (x) => { const p = `${TH}/${k}_${x}.jpg`; return fs.existsSync(p) ? d.createTexture(k + x).setImage(fs.readFileSync(p)).setMimeType('image/jpeg') : null }
    const r = tex('r'), m = d.createMaterial('k' + k).setBaseColorTexture(tex('c')).setMetallicRoughnessTexture(r).setOcclusionTexture(r).setNormalTexture(tex('n')).setMetallicFactor(1).setRoughnessFactor(1).setDoubleSided(true)
    if (k === '5') m.setEmissiveTexture(tex('e')).setEmissiveFactor([1, 1, 1])
    d.getRoot().listMeshes().forEach(q => q.listPrimitives().forEach(p => p.setMaterial(m))); fn.mergeDocuments(doc, d)
  }
  const s = doc.getRoot().listScenes(); s.slice(1).forEach(x => { x.listChildren().forEach(n => s[0].addChild(n)); x.dispose() }); const b = doc.getRoot().listBuffers(); doc.getRoot().listAccessors().forEach(a => a.setBuffer(b[0])); b.slice(1).forEach(x => x.dispose())
  await finish(doc, 'assets/things.glb', 512, 84)
}
for (const [n, src, max] of [['room', '/tmp/assets/room.glb', 512], ['max', '/tmp/assets/max.glb', 1024], ['mia', '/tmp/assets/mia.glb', 1024]]) if (!only || only === n) await finish(await io.read(src), `assets/${n}.glb`, max)
