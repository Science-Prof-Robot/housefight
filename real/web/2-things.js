// ---- Things to throw, modelled in Blender (blender/things.py) ----------------
const TALL_ = [.105, .026, .06, .045, .2, .35, .27, .235, .245, .08, .024, .36, .125, .07, .07, .3, .32, .35], wares = {}
/** A thing whose origin is its middle. */
function thing(k, n = 0) {
  const g = new T.Group(), inner = new T.Group(); g.add(inner)
  inner.add(wares['k' + k + (k === 3 ? '_' + n % 4 : '')].clone()); inner.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
  g.userData.tall = TALL_[k]; inner.position.y = -g.userData.tall / 2
  return g
}
