"""Model the Housefight room, path-trace its light into a lightmap, export both.
Coordinates here are the game's: x right, y up, z towards the player's start."""
import os; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
import bpy, bmesh, math, random, sys, numpy as np
from mathutils import Vector, Matrix, Euler
SIZE, SPP = int(sys.argv[-2]), int(sys.argv[-1])
A = '/tmp/assets'
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
P = lambda x, y, z: Vector((x, -z, y))

mats = {}
def mat(name, color=(.8, .8, .8), rough=.6, metal=0, emit=0, image=None):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = emit
    mats[name] = m; return m
WALL = mat('wall', (.78, .74, .67), .9); CLAY = mat('clay', (.47, .225, .155), .9); CEIL = mat('ceiling', (.86, .85, .82), .95); TRIM = mat('trim', (.84, .83, .80), .4)
FLOOR = mat('floor', (.38, .27, .18), .4); OAK = mat('oak', (.40, .23, .12), .45); WALNUT = mat('walnut', (.16, .08, .045), .42)
NAVY = mat('navy', (.035, .06, .13), .38); STONE = mat('stone', (.80, .79, .76), .18); TILE = mat('tile', (.82, .83, .82), .12); STEEL = mat('steel', (.62, .62, .61), .3, 1)
BRASS = mat('brass', (.78, .56, .26), .28, 1); BLACK = mat('black', (.012, .012, .014), .2); LINEN = mat('linen', (.74, .69, .60), .95); RUG = mat('rug', (.30, .22, .20), 1)
SHADE = mat('shade', (.75, .13, .08), .35); BULB = mat('bulb', (1, .78, .5), .5, 0, 18); PAPER = mat('paper', (.80, .76, .66), .9); SCREEN = mat('screen', (.01, .01, .013), .06)
BOOKS = [mat(f'book{i}', c, .7) for i, c in enumerate([(.35, .08, .05), (.06, .11, .24), (.62, .42, .12), (.1, .2, .15), (.7, .66, .56), (.2, .07, .13)])]
ARTS = [mat(f'art{i}', (.6, .55, .48), .8) for i in range(4)]

def add(me, name, m, x, y, z, ry=0, rx=0, rz=0):
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); o.location = P(x, y, z); o.rotation_euler = Euler((rx, rz, ry))
    if m: me.materials.append(m)
    return o
def box(m, x, y, z, w, h, d, r=.004, ry=0, seg=2, rx=0, rz=0):
    me = bpy.data.meshes.new('box'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    r = min(r, w * .45, h * .45, d * .45)
    if r > .0005: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, affect='EDGES', profile=.5)
    bm.to_mesh(me); bm.free()
    return add(me, 'box', m, x, y, z, ry, rx, rz)
def spin(m, pts, x, y, z, n=40, smooth=True):
    vs, fs = [], []
    for r, h in pts:
        for i in range(n): a = 2 * math.pi * i / n; vs.append((r * math.cos(a), r * math.sin(a), h))
    for k in range(len(pts) - 1):
        for i in range(n): j = (i + 1) % n; fs.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    me = bpy.data.meshes.new('spin'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: me.shade_smooth()
    return add(me, 'spin', m, x, y, z)
def rod(m, x, y, z, r0, r1, h, n=20): return spin(m, [(0, 0), (r0, 0), (r1, h), (0, h)], x, y, z, n, False)

# ---- Shell, with real holes for the windows ----
H = 3.0
def slab(m, x0, x1, y0, y1, z0, z1): return box(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0)
slab(FLOOR, -6, 6, -.1, 0, -4.5, 4.5); slab(CEIL, -6.2, 6.2, H, H + .1, -4.7, 4.7)
slab(CLAY, -6.2, 6.2, -.02, H + .02, -4.7, -4.5); slab(WALL, -6.2, 6.2, -.02, H + .02, 4.5, 4.7)
E = dict(y0=1.32, y1=2.52, z0=-1.3, z1=1.3); W = dict(y0=.8, y1=2.5, z0=1.95, z1=3.95)
HOLES = []
for s, w in ((1, E), (-1, W)):
    a, b = (6, 6.2) if s > 0 else (-6.2, -6)
    o = slab(WALL, a, b, -.02, H + .02, -4.52, 4.52); hole = slab(WALL, a - .1, b + .1, w['y0'], w['y1'], w['z0'], w['z1']); md = o.modifiers.new('window', 'BOOLEAN'); md.object = hole; md.operation = 'DIFFERENCE'; md.solver = 'EXACT'; HOLES.append(hole)
    cy, cz, hh, ww, X = (w['y0'] + w['y1']) / 2, (w['z0'] + w['z1']) / 2, w['y1'] - w['y0'], w['z1'] - w['z0'], s * 6.1
    for q in (-1, 1): box(TRIM, X, cy, cz + q * (ww / 2 - .03), .07, hh, .06); box(TRIM, X, cy + q * (hh / 2 - .03), cz, .07, .06, ww)
    box(TRIM, X, cy, cz, .05, hh, .045); box(TRIM, X, cy + hh * .18, cz, .035, .03, ww)
    box(TRIM, s * 5.97, w['y0'] - .02, cz, .2, .04, ww + .16, .008)
    for q in (-1, 1): box(TRIM, s * 5.99, cy, cz + q * (ww / 2 + .045), .03, hh + .18, .09)
    box(TRIM, s * 5.99, w['y1'] + .045, cz, .03, .09, ww + .18)
for z, n in ((-4.485, 1), (4.485, -1)): box(TRIM, 0, .07, z, 12, .14, .03, .006); box(TRIM, 0, H - .045, z, 12, .1, .06, .02)
for x in (-5.985, 5.985): box(TRIM, x, .07, 0, .03, .14, 9, .006); box(TRIM, x, H - .045, 0, .06, .1, 9, .02)
# Door.
box(TRIM, -.6, 1.05, 4.47, 1.12, 2.16, .05, .008); box(OAK, -.6, 1.02, 4.45, .92, 2.02, .05, .004)
for y, h in ((.52, .74), (1.44, .84)):
    for x in (-.8, -.4): box(OAK, x, y, 4.425, .3, h, .02, .008)
rod(BRASS, -.96, 1.0, 4.41, .012, .012, .02); box(BRASS, -.92, 1.0, 4.385, .13, .02, .02, .008)
# Curtains.
def curtain(x, z, w, h, top, m):
    n, k = 90, 14; vs, fs = [], []
    for j in range(k + 1):
        for i in range(n + 1):
            u = i / n; v = j / k; amp = .028 * (.6 + .5 * v); vs.append((amp * math.sin(u * 46 + math.sin(u * 9) * 1.4) + .008 * math.sin(v * 5 + u * 20), -(u - .5) * w * (1 - .1 * math.sin(v * 3.1)), top - v * h))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; fs.append((a, a + 1, a + n + 2, a + n + 1))
    me = bpy.data.meshes.new('curtain'); me.from_pydata(vs, [], fs); me.shade_smooth(); o = add(me, 'curtain', m, x, 0, z); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .004
for z in (1.68, 4.18): curtain(-5.88, z, .5, 2.6, 2.68, LINEN)
r = rod(BRASS, -5.88, 2.7, 2.95 + 1.45, .012, .012, 2.9); r.rotation_euler = (math.radians(-90), 0, 0); r.location = P(-5.88, 2.7, 4.4)

# ---- Furniture, on the same boxes the Blood rules use ----
def shaker(x, y, z, w, h, axis, face, m=NAVY, handle='bar'):
    t = .02
    def part(u, v, a, b, d, mm=m, o=0): box(mm, *( (x + u, y + v, z + face * (t / 2 + o)) if axis == 'x' else (x + face * (t / 2 + o), y + v, z + u)), *((a, b, d) if axis == 'x' else (d, b, a)), .0025)
    part(0, 0, w - .006, h - .006, t); f = .06
    for q in (-1, 1): part(q * (w / 2 - .003 - f / 2), 0, f, h - .006, .012, o=t * .8); part(0, q * (h / 2 - .003 - f / 2), w - f * 2, f, .012, o=t * .8)
    if handle: part(w / 2 - .035 if h > .3 else 0, h / 2 - .14 if h > .3 else 0, .012 if h > .3 else .14, .13 if h > .3 else .012, .012, BRASS, .045); [part(w / 2 - .035 if h > .3 else q * .06, (h / 2 - .14 + q * .055) if h > .3 else 0, .008, .008, .03, BRASS, .028) for q in (-1, 1)]
def counter(x, z, hx, hz, top, n, axis, face, m=NAVY, stone=STONE, skip=()):
    d = .025; box(BLACK, x, .05, z, hx * 2 - .06, .1, hz * 2 - .06, 0); box(m, x - (face * .012 if axis == 'z' else 0), (.1 + top - .03) / 2, z - (face * .012 if axis == 'x' else 0), hx * 2 - (.024 if axis == 'z' else 0), top - .13, hz * 2 - (.024 if axis == 'x' else 0), .002)
    if stone: box(stone, x, top - .015, z, hx * 2 + .01, .03, hz * 2 + .01, .003)
    L = (hx if axis == 'x' else hz) * 2 / n
    for k in range(n):
        o = -(hx if axis == 'x' else hz) + L * (k + .5); px, pz = (x + o, z + face * (hz - .024)) if axis == 'x' else (x + face * (hx - .024), z + o)
        if k in skip: continue
        shaker(px, top - .03 - .1, pz, L, .16, axis, face, m); shaker(px, (.1 + top - .21) / 2, pz, L, top - .31, axis, face, m)
counter(5.65, 0, .35, 2.4, .92, 7, 'z', -1); counter(3.3, -4.15, 1.4, .35, .92, 4, 'x', 1, skip=(1,))
# Oven and hob.
ox = 3.3 - 1.4 + .7 * 1.5; box(STEEL, ox, .49, -3.81, .68, .76, .04, .004); box(BLACK, ox, .42, -3.788, .58, .42, .012, .004); box(STEEL, ox, .69, -3.75, .56, .02, .02, .008); [box(STEEL, ox + q * .26, .69, -3.77, .015, .015, .05, .004) for q in (-1, 1)]
for i in range(5):
    k = rod(STEEL, ox - .22 + i * .11, .8, -3.79, .02, .018, .025); k.rotation_euler = (math.radians(90), 0, 0)
box(BLACK, ox + .1, .923, -4.13, .62, .008, .5, .003)
# Sink and tap.
box(STEEL, 5.62, .915, .45, .42, .014, .62, .004); box(mat('dark', (.03, .03, .032), .4, .8), 5.62, .9225, .45, .36, .002, .56, 0)
rod(STEEL, 5.86, .92, .45, .018, .014, .28); t = rod(STEEL, 5.86, 1.2, .45, .012, .01, .2); t.rotation_euler = (0, math.radians(-100), 0)
slab(TILE, 1.9, 4.7, .92, 1.62, -4.5, -4.488); slab(TILE, 5.988, 6, .92, 1.28, -2.4, 2.4)
# Shelf above the hob wall, with crockery.
box(OAK, 3.3, 1.72, -4.38, 2.6, .04, .24, .004); [box(BRASS, 3.3 + q, 1.64, -4.42, .02, .13, .14, .002) for q in (-1.1, 0, 1.1)]
for i in range(9): spin(STONE if i % 3 else CLAY, [(0, 0), (.035, 0), (.05, .03), (.055, .09), (.05, .09), (.045, .03), (0, .015)], 2.2 + i * .13 + (i // 3) * .25, 1.74, -4.38)
for i in range(6): spin(STONE, [(0, 0), (.06, 0), (.11, .012), (.11, .016), (0, .008)], 3.05, 1.74 + i * .012, -4.38)
# Fridge.
box(STEEL, 5.58, .95, 4.05, .84, 1.86, .84, .012); 
for y, h in ((1.38, .98), (.46, .82)): box(STEEL, 5.145, y, 4.05, .035, h, .82, .008); box(STEEL, 5.09, y + (-.2 if y > 1 else .2), 3.72, .022, .5, .022, .009)
# Tables and stools.
def table(x, z, hx, hz, a, b, leg, m, splay=0):
    box(m, x, (a + b) / 2, z, hx * 2, b - a, hz * 2, .012, seg=3)
    for p in (-1, 1):
        for q in (-1, 1): l = rod(m, x + p * (hx - .07), 0, z + q * (hz - .07), leg * .62, leg, a)
    if hx > .3:
        for q in (-1, 1): box(m, x, a - .04, z + q * (hz - .07), hx * 2 - .16, .08, .02, .002); box(m, x + q * (hx - .07), a - .04, z, .02, .08, hz * 2 - .16, .002)
table(-3.4, 0, .45, .8, .34, .42, .024, WALNUT); table(1.4, 0, .6, 1.1, .7, .76, .038, OAK); table(1.4, 1.6, .2, .2, .4, .46, .018, OAK); table(1.4, -1.6, .2, .2, .4, .46, .018, OAK)
box(RUG, -3.3, .006, 0, 2.7, .012, 3.8, .004)
# Television unit and screen.
counter(-3.4, -4.18, 1.1, .28, .55, 3, 'x', 1, WALNUT, None) if False else None
box(WALNUT, -3.4, .31, -4.18, 2.2, .48, .56, .006); [box(WALNUT, -3.4 + (k - 1) * .73, .31, -3.895, .715, .44, .018, .003) for k in range(3)]; [box(BRASS, -3.4 + (k - 1) * .73, .49, -3.876, .12, .01, .02, .003) for k in range(3)]; [rod(WALNUT, -3.4 + p, 0, -4.18 + q, .015, .022, .08) for p in (-1, 1) for q in (-.2, .2)]
box(BLACK, -3.4, 1.5, -4.46, 1.56, .9, .05, .006); box(SCREEN, -3.4, 1.503, -4.433, 1.53, .865, .003, 0)
# Bookcase.
for y in (.02, .49, .98): box(OAK, -3.6, y, 4.24, 2.2, .035, .48, .003)
for q in (-1, 0, 1): box(OAK, -3.6 + q * 1.083, .5, 4.24, .035, .97, .47, .003)
box(OAK, -3.6, .5, 4.475, 2.2, .97, .01, 0)
for y in (.04, .51):
    for q0 in (-1.06, .03):
        q = q0
        while q < q0 + .95:
            w, h, d = random.uniform(.018, .05), random.uniform(.24, .39), random.uniform(.17, .25)
            if random.random() < .08: q += .1; continue
            box(random.choice(BOOKS), -3.6 + q + w / 2, y + h / 2, 4.05 + d / 2, w, h, d, .0025, rz=0); q += w + .002
# Sideboard, side tables.
box(WALNUT, 2.9, .465, 4.2, 2.2, .77, .6, .006); [box(WALNUT, 2.9 + (k - 1.5) * .545, .465, 3.893, .53, .73, .018, .003) for k in range(4)]; [box(BRASS, 2.9 + (k - 1.5) * .545 + (.2 if k % 2 == 0 else -.2), .6, 3.876, .01, .16, .02, .003) for k in range(4)]; box(BLACK, 2.9, .04, 4.22, 2.1, .08, .5, 0)
for z in (1.75, -1.75):
    box(WALNUT, -5.65, .535, z, .5, .03, .5, .008); box(WALNUT, -5.65, .42, z, .44, .14, .44, .004); box(BRASS, -5.42, .42, z, .02, .012, .1, .003); [rod(WALNUT, -5.65 + p, 0, z + q, .013, .02, .36) for p in (-.19, .19) for q in (-.19, .19)]
# Pendant.
rod(BLACK, 1.4, 2.42, 0, .004, .004, .58, 8); spin(SHADE, [(.02, .24), (.05, .235), (.09, .19), (.2, .09), (.27, 0), (.266, 0), (.196, .092), (.085, .185), (.0, .2)], 1.4, 2.2, 0, 56); spin(BULB, [(0, -.06), (.03, -.05), (.045, -.02), (.035, .02), (0, .05)], 1.4, 2.29, 0, 20)
# Pictures.
def art(m, x, y, z, w, h, axis, face):
    f = lambda mm, a, b, d, o: box(mm, *((x, y, z + face * o) if axis == 'x' else (x + face * o, y, z)), *((a, b, d) if axis == 'x' else (d, b, a)), .002)
    f(BLACK, w + .05, h + .05, .03, .0); f(PAPER, w, h, .004, .0165); f(m, w * .72, h * .76, .003, .019)
art(ARTS[0], -5.98, 1.62, -.58, .75, 1.0, 'z', 1); art(ARTS[1], -5.98, 1.62, .42, .75, 1.0, 'z', 1); art(ARTS[2], -3.6, 1.85, 4.48, 1.5, .85, 'x', -1); art(ARTS[3], .55, 1.7, -4.48, .8, 1.0, 'x', 1)
box(TRIM, .1, 1.25, 4.49, .08, .12, .012, .003)

# ---- Two scanned-quality models from the Khronos sample set ----
def bring(name, fit, at, ry=0):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{A}/gsa/Models/{name}/glTF-Binary/{name}.glb')
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']; bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]; lo = Vector(map(min, zip(*pts))); hi = Vector(map(max, zip(*pts))); d = hi - lo; print('ASSET', name, tuple(round(v, 2) for v in d), [m.name for o in ms for m in o.data.materials])
    k = fit(d); T = Matrix.Translation(P(*at)) @ Matrix.Rotation(ry, 4, 'Z') @ (Matrix.Diagonal((*k, 1)) if isinstance(k, tuple) else Matrix.Scale(k, 4)) @ Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    for o in ms: w = o.matrix_world.copy(); o.parent = None; o.matrix_world = T @ w
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    return ms
SOFA = bring('SheenWoodLeatherSofa', lambda d: (2.4 / d.x, 1.05 / d.y, .95 / d.z), (-5.42, 0, 0), math.pi / 2)
LEAFY = bring('DiffuseTransmissionPlant', lambda d: 1.35 / d.z, (-5.45, 0, -3.85)); LEAFY += bring('GlassVaseFlowers', lambda d: .42 / d.z, (3.72, .85, 4.28))

for o in [o for o in bpy.data.objects if o.modifiers]:
    bpy.context.view_layer.objects.active = o; [bpy.ops.object.modifier_apply(modifier=m.name) for m in list(o.modifiers)]
for o in HOLES: bpy.data.objects.remove(o)

# ---- One mesh, two UV maps: metres for materials, an atlas for light ----
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    me = o.data; mine = not me.uv_layers
    if mine: me.uv_layers.new(name='UVMap')
    else:
        me.uv_layers[0].name = 'UVMap'
        while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
    while me.color_attributes: me.color_attributes.remove(me.color_attributes[0])
    if mine:
        uv = me.uv_layers[0].data; mw = o.matrix_world; long = max(range(3), key=lambda i: o.dimensions[i]); off = random.random() * 3
        for p in me.polygons:
            n = p.normal; a = max(range(3), key=lambda i: abs(n[i])); u, v = [(1, 2), (0, 2), (0, 1)][a]
            if v != long and u == long and p.material_index == 0: u, v = v, u   # the grain runs along the piece
            for l in p.loop_indices: c = me.vertices[me.loops[l].vertex_index].co; w = (c if o.name.startswith(('spin',)) else c); uv[l].uv = (w[u] + off, w[v] + off * 1.7)
    # Pictures and the rug carry one image from edge to edge.
    nm = o.data.materials[0].name if o.data.materials else ''
    if nm.startswith('art') or nm == 'rug':
        uv = me.uv_layers[0].data; dims = sorted(range(3), key=lambda i: -o.dimensions[i])[:2]; a, b = (dims if nm == 'rug' else sorted(dims)); a, b = (b, a) if nm == 'rug' else (a, b)
        for l in me.loops: c = me.vertices[l.vertex_index].co; uv[l.index].uv = (c[a] / o.dimensions[a] + .5, c[b] / o.dimensions[b] + .5)
# Leaves and petals are far too many scraps for the light atlas; the browser lights them like it lights people.
bpy.ops.object.select_all(action='DESELECT')
for o in LEAFY: o.select_set(True)
bpy.context.view_layer.objects.active = LEAFY[0]; bpy.ops.object.join(); L = bpy.context.view_layer.objects.active; L.name = 'leafy'; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); L.select_set(False)
for o in SOFA:   # welded and thinned, so it unwraps into a few large pieces
    bm = bmesh.new(); bm.from_mesh(o.data); a = len(bm.verts); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004); print('SOFA', o.data.materials[0].name, a, len(bm.verts)); bm.to_mesh(o.data); bm.free()
ALL = [o for o in bpy.data.objects if o.type == 'MESH' and o != L]
print('PARTS', len(ALL), sorted(((len(o.data.vertices), o.data.materials[0].name) for o in ALL), reverse=True)[:14], sum(len(o.data.vertices) for o in ALL))
for o in ALL: o.select_set(True)
bpy.context.view_layer.objects.active = ALL[0]; bpy.ops.object.join(); R = bpy.context.view_layer.objects.active; R.name = 'room'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# Nobody sees the outside of the walls, so it gets no light of its own.
bm = bmesh.new(); bm.from_mesh(R.data); gone = []
for f in bm.faces:
    c, n = f.calc_center_median(), f.normal
    if (abs(c.x) > 6.15 and n.x * c.x > 4) or (abs(c.y) > 4.65 and n.y * c.y > 4) or (c.z > H + .01) or (c.z < -.01): gone.append(f)
print('OUTSIDE', len(gone)); bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(R.data); bm.free()
R.data.uv_layers.new(name='Light'); R.data.uv_layers.active_index = 1
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0, area_weight=0, scale_to_bounds=False, correct_aspect=True)
bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=1.6 / SIZE, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
uv = np.empty(len(R.data.loops) * 2, 'f'); R.data.uv_layers[1].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); ua = wa = 0
R.data.calc_loop_triangles()
for t in R.data.loop_triangles: a, b, c = uv[list(t.loops)]; ua += abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; wa += t.area
for i in reversed([i for i, m in enumerate(R.data.materials) if m is None]): R.data.materials.pop(index=i)
print('ROOM verts', len(R.data.vertices), 'atlas filled %.2f' % ua, 'pixels a metre %.0f' % (SIZE * (ua / wa) ** .5), flush=True)
assert ua > .3 or SIZE < 0, 'the light atlas is mostly empty'

# ---- Light ----
# A black jacket round the house, open at the windows, so no sky creeps in along the joints.
JAC = bpy.data.materials.new('jacket'); JAC.use_nodes = True; JAC.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
slab(JAC, -7, 7, -.5, -.11, -5.5, 5.5); slab(JAC, -7, 7, H + .11, H + .5, -5.5, 5.5); slab(JAC, -7, 7, -.5, H + .5, -5.5, -4.71); slab(JAC, -7, 7, -.5, H + .5, 4.71, 5.5)
for s, w in ((1, E), (-1, W)):
    a, b = sorted((s * 6.201, s * 6.3)); slab(JAC, a, b, -.5, w['y0'] - .001, -5.5, 5.5); slab(JAC, a, b, w['y1'] + .001, H + .5, -5.5, 5.5); slab(JAC, a, b, w['y0'] - .01, w['y1'] + .01, -5.5, w['z0'] - .001); slab(JAC, a, b, w['y0'] - .01, w['y1'] + .01, w['z1'] + .001, 5.5)
w = bpy.data.worlds.new('sky'); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.74, .85, 1, 1); bg.inputs[1].default_value = 7.5
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 34; sun.angle = .012; sun.color = (1, .80, .58); so = bpy.data.objects.new('sun', sun); S.collection.objects.link(so)
so.rotation_euler = (P(.86, -.50, -.42)).to_track_quat('-Z', 'Y').to_euler()
for s, q in ((1, E), (-1, W)):
    l = bpy.data.lights.new('portal', 'AREA'); l.shape = 'RECTANGLE'; l.size = q['z1'] - q['z0']; l.size_y = q['y1'] - q['y0']; l.cycles.is_portal = True; o = bpy.data.objects.new('portal', l); S.collection.objects.link(o); o.location = P(s * 6.32, (q['y0'] + q['y1']) / 2, (q['z0'] + q['z1']) / 2); o.rotation_euler = P(-s, 0, 0).to_track_quat('-Z', 'Y').to_euler()
for (x, y, z, e, r) in ((1.4, 2.19, 0, 22, .1), (3.3, 2.9, -2.6, 14, .25), (-3, 2.9, 0, 12, .25), (3.6, 2.9, 2.4, 10, .25)):
    l = bpy.data.lights.new('lamp', 'AREA'); l.energy = e; l.size = r; l.color = (1, .89, .76); o = bpy.data.objects.new('lamp', l); S.collection.objects.link(o); o.location = P(x, y, z)
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = SPP; C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"; C.max_bounces = 10; C.diffuse_bounces = 8; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 8; S.render.threads_mode = 'AUTO'
bpy.ops.wm.save_as_mainfile(filepath='/tmp/assets/room.blend')

img = bpy.data.images.new('light', SIZE, SIZE, float_buffer=True, alpha=True)
for m in R.data.materials:
    m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    for l in [l for l in m.node_tree.links if l.to_socket.name in ('Alpha',)]: pass
R.select_set(True); bpy.context.view_layer.objects.active = R
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, margin_type='EXTEND', use_clear=True)
px = np.empty(SIZE * SIZE * 4, 'f'); img.pixels.foreach_get(px); np.save('/tmp/assets/light.npy', px.reshape(SIZE, SIZE, 4)[::-1])
for m in R.data.materials: m.node_tree.nodes.remove(next(n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image == img))
for i in bpy.data.images:
    if i.size[0] > 512: i.scale(512, 512)
bpy.ops.object.select_all(action='DESELECT'); R.select_set(True); L.select_set(True); R.data.uv_layers.active_index = 0; R.data.uv_layers[0].active_render = True
bpy.ops.export_scene.gltf(filepath=f'{A}/room.glb', use_selection=True, export_image_format='JPEG', export_jpeg_quality=82, export_yup=True, export_attributes=False, export_draco_mesh_compression_enable=False)
