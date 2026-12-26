"""Model the throwable items with procedural materials, bake each to one small texture set, export.
Usage: things.py SIZE [kind ...]. Game coordinates: x right, y up, z to the front; every item stands on y = 0."""
import bpy, bmesh, math, random, sys, os, numpy as np
from mathutils import Vector, Matrix, Euler, noise
args = sys.argv[sys.argv.index('things.py') + 1:] if 'things.py' in sys.argv else [a for a in sys.argv[1:] if a.isdigit()]
SIZE = int(args[0]); ONLY = [int(a) for a in args[1:]]
OUT = '/tmp/assets/th'; TAU = 2 * math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
S.render.engine = 'CYCLES'; S.cycles.use_denoising = False; S.world = bpy.data.worlds.new('w'); S.render.bake.use_selected_to_active = False
P = lambda x, y, z: Vector((x, -z, y))

# ---- Materials: every one is a colour, a roughness, a metalness and a height, all procedural ----
INFO = {}
class N:
    """A tiny expression builder over shader nodes."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.c = s.t.nodes.new('ShaderNodeTexCoord').outputs['Object']
    def put(s, v, sock):
        if hasattr(v, 'links') or hasattr(v, 'is_output'): s.t.links.new(v, sock)
        else: sock.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and len(sock.default_value) == 4 else v
    def at(s, *k):
        n = s.t.nodes.new('ShaderNodeVectorMath'); n.operation = 'MULTIPLY'; s.put(s.c, n.inputs[0]); n.inputs[1].default_value = P(*k) if 0 else (k[0], k[2], k[1]); return n.outputs[0]
    def noise(s, scale, detail=4, rough=.6, at=None, warp=0):
        n = s.t.nodes.new('ShaderNodeTexNoise'); s.put(at or s.c, n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = warp; return n.outputs[0]
    def cells(s, scale, at=None, kind='F1'):
        n = s.t.nodes.new('ShaderNodeTexVoronoi'); s.put(at or s.c, n.inputs['Vector']); n.inputs['Scale'].default_value = scale; n.feature = kind; return n.outputs['Distance']
    def ramp(s, v, *stops):
        n = s.t.nodes.new('ShaderNodeValToRGB'); s.put(v, n.inputs[0]); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
        return n.outputs[0]
    def op(s, o, a, b=0.):
        n = s.t.nodes.new('ShaderNodeMath'); n.operation = o; s.put(a, n.inputs[0]); s.put(b, n.inputs[1]); return n.outputs[0]
    def mix(s, f, a, b):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; s.put(f, n.inputs[0]); s.put(a, n.inputs[6]); s.put(b, n.inputs[7]); return n.outputs[2]
    def axis(s, i):
        n = s.t.nodes.new('ShaderNodeSeparateXYZ'); s.put(s.c, n.inputs[0]); return n.outputs[{'x': 0, 'y': 2, 'z': 1}[i]]
    def image(s, path, sx, sy, ox=.5, oy=.5, plane='xy'):
        a, b = s.axis(plane[0]), s.axis(plane[1]); n = s.t.nodes.new('ShaderNodeCombineXYZ'); s.put(s.op('ADD', s.op('MULTIPLY', a, 1 / sx), ox), n.inputs[0]); s.put(s.op('ADD', s.op('MULTIPLY', b, 1 / sy), oy), n.inputs[1])
        i = s.t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(path); s.put(n.outputs[0], i.inputs[0]); i.extension = 'EXTEND'; return i.outputs[0]
    def done(s, color, rough=.5, metal=0., bump=None, dist=.001, glow=None):
        b = s.t.nodes.new('ShaderNodeBsdfDiffuse'); o = s.t.nodes.new('ShaderNodeOutputMaterial')
        if bump is not None: n = s.t.nodes.new('ShaderNodeBump'); s.put(bump, n.inputs['Height']); n.inputs['Distance'].default_value = dist; n.inputs['Strength'].default_value = 1; s.t.links.new(n.outputs[0], b.inputs['Normal'])
        e = s.t.nodes.new('ShaderNodeEmission'); INFO[s.m.name] = (s, color, rough, metal, b, o, e, glow); s.t.links.new(b.outputs[0], o.inputs[0]); return s.m

def glaze(name, c, dark=.8, rough=.12, speck=.0):
    n = N(name); f = n.noise(9, 3); col = n.mix(f, tuple(v * dark for v in c), c)
    if speck: col = n.mix(n.ramp(n.cells(260), (.0, 1.), (.16, 1.), (.2, 0.)), col, tuple(v * speck for v in c))
    return n.done(col, n.op('ADD', n.op('MULTIPLY', n.noise(40), .1), rough - .04), 0., n.noise(16, 2), .0016)
def wood(name, a, b, along='x', rough=.42, scale=1):
    n = N(name); k = dict(x=(3, 60, 60), y=(60, 3, 60), z=(60, 60, 3))[along]; g = n.noise(1.2 * scale, 7, .62, n.at(*k), .8); fine = n.noise(5 * scale, 3, .7, n.at(*k))
    return n.done(n.mix(n.op('MULTIPLY', fine, .5), n.ramp(g, (.3, a), (.5, tuple((p + q) / 2 for p, q in zip(a, b))), (.68, b)), tuple(v * .6 for v in a)), n.op('ADD', n.op('MULTIPLY', g, .25), rough - .1), 0., fine, .0006)
def metal(name, c, rough=.24, along=(200, 8, 200), wear=.16):
    n = N(name); br = n.noise(1, 3, .6, n.at(*along)); sm = n.noise(14, 5, .65)
    return n.done(n.mix(sm, tuple(v * .86 for v in c), c), n.op('ADD', n.op('MULTIPLY', br, .12), n.op('ADD', n.op('MULTIPLY', sm, wear), rough - .12)), 1., br, .00012)
def plastic(name, c, rough=.42): n = N(name); return n.done(c, n.op('ADD', n.op('MULTIPLY', n.noise(30, 4), .16), rough - .08), 0., n.cells(900), .00012)
def weave(name, color, scale=900, rough=.95, dist=.0009, n=None):
    n = n or N(name); a = n.op('SINE', n.op('MULTIPLY', n.axis('x'), scale)); b = n.op('SINE', n.op('MULTIPLY', n.axis('z'), scale)); h = n.op('ADD', n.op('MULTIPLY', a, b), n.noise(300)); sh = n.ramp(n.op('ADD', n.op('MULTIPLY', h, .25), .4), (.1, .72), (.8, 1.))
    m = n.t.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = 'MULTIPLY'; m.inputs[0].default_value = 1; n.put(color(n) if callable(color) else color, m.inputs[6]); n.put(sh, m.inputs[7]); return n.done(m.outputs[2], rough, 0., h, dist)

# ---- Shapes ----
def obj(me, m, smooth=True):
    o = bpy.data.objects.new('p', me); S.collection.objects.link(o)
    if m: me.materials.append(m)
    if smooth: me.shade_smooth()
    return o
def spin(m, pts, n=64, fine=.0, wob=None, x=0, y=0, z=0, rot=None, down=0):
    """Lathe a profile of (radius, height); points close together make a crisp edge.
    A profile runs up the outside and down the inside; `down` marks one that runs the other way."""
    if down: pts = pts[::-1]
    if fine:
        q = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            k = max(1, int(math.dist(a, b) / fine)); q += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(1, k + 1)]
        pts = q
    vs, fs = [], []
    for r, h in pts:
        for i in range(n):
            a = TAU * i / n; d = wob(a, h, r) if wob else 0; vs.append(P((r + d) * math.cos(a), h, (r + d) * math.sin(a)))
    for k in range(len(pts) - 1):
        for i in range(n): j = (i + 1) % n; fs.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j))
    me = bpy.data.meshes.new('s'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
    o = obj(me, m); o.location = P(x, y, z)
    if rot: o.rotation_euler = rot
    return o
def curve(pts, k=8):
    """Smooth a profile (Catmull-Rom); repeat a point to keep a corner."""
    out = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        if b == c: continue
        for j in range(k): t = j / k; out.append(tuple(.5 * ((2 * q) + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, d)))
    return out + [pts[-1]]
def box(m, x, y, z, w, h, d, r=.004, seg=4, rot=None):
    me = bpy.data.meshes.new('b'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts); r = min(r, w * .48, h * .48, d * .48)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, affect='EDGES', profile=.5); bm.to_mesh(me); bm.free(); o = obj(me, m); o.location = P(x, y, z)
    if rot: o.rotation_euler = rot
    return o
def pipe(m, pts, r, n=16, flat=1, cap=True):
    """Sweep a circle (or an ellipse) along smoothed points; r may be a list."""
    q = curve([tuple(p) for p in pts], 8); rs = r if isinstance(r, (list, tuple)) else [r] * len(pts); vs, fs = [], []; up = Vector((0, 0, 1))
    for i, p in enumerate(q):
        t = (Vector(q[min(i + 1, len(q) - 1)]) - Vector(q[max(i - 1, 0)])).normalized(); t = P(*t); a = t.cross(up); a = a.normalized() if a.length > 1e-3 else Vector((1, 0, 0)); b = t.cross(a).normalized(); f = i / (len(q) - 1) * (len(rs) - 1); k = min(int(f), len(rs) - 2); R = rs[k] + (rs[k + 1] - rs[k]) * (f - k)
        for j in range(n): w = TAU * j / n; vs.append(P(*p) + a * math.cos(w) * R + b * math.sin(w) * R * flat)
    for i in range(len(q) - 1):
        for j in range(n): k = (j + 1) % n; fs.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    if cap: fs += [tuple(range(n))[::-1], tuple(range((len(q) - 1) * n, len(q) * n))]
    me = bpy.data.meshes.new('t'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return obj(me, m)
def ball(m, x, y, z, r, s=(1, 1, 1), n=24): me = bpy.data.meshes.new('o'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=n * 2 // 3, radius=r); bm.to_mesh(me); bm.free(); o = obj(me, m); o.location = P(x, y, z); o.scale = (s[0], s[2], s[1]); return o
def loft(m, rings):
    n = len(rings[0]); vs = [P(*p) for r in rings for p in r]; fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(n)] + [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    me = bpy.data.meshes.new('l'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return obj(me, m)
def plate_of(m, outline, y0, y1, r=.002, plane='xz', off=(0, 0, 0)):
    """A flat shape with a thickness and softened edges."""
    me = bpy.data.meshes.new('f'); bm = bmesh.new(); f3 = (lambda a, b, h: P(a + off[0], h + off[1], b + off[2])) if plane == 'xz' else (lambda a, b, h: P(a + off[0], b + off[1], h + off[2]))
    f = bm.faces.new([bm.verts.new(f3(a, b, y0)) for a, b in outline]); e = bmesh.ops.extrude_face_region(bm, geom=[f]); d = f3(0, 0, y1) - f3(0, 0, y0)
    bmesh.ops.translate(bm, vec=d, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    es = [e for e in bm.edges if len(e.link_faces) == 2 and any(len(g.verts) > 4 for g in e.link_faces)]; bmesh.ops.bevel(bm, geom=es, offset=r, segments=3, affect='EDGES', profile=.5); bm.to_mesh(me); bm.free(); return obj(me, m)
def tufts(o, m, count, length, width, lean=.6, keep=lambda p, n: True):
    """Short fur: thin curved blades standing on a surface."""
    me = o.data; me.calc_loop_triangles(); T3 = [(me.vertices[a].co.copy(), me.vertices[b].co.copy(), me.vertices[c].co.copy()) for a, b, c in (t.vertices for t in me.loop_triangles)]; w = [(b - a).cross(c - a).length for a, b, c in T3]; vs, fs, ns = [], [], []
    for a, b, c in random.choices(T3, w, k=count):
        u, v = random.random(), random.random(); u, v = (1 - u, 1 - v) if u + v > 1 else (u, v); p = a + (b - a) * u + (c - a) * v; nn = (b - a).cross(c - a).normalized()
        if not keep(p, nn): continue
        d = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1) - .8)).normalized(); d = (nn + (d - nn * d.dot(nn)) * lean * random.random()).normalized(); s = nn.cross(Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1)))).normalized() * width; l = length * random.uniform(.6, 1.2); i = len(vs)
        vs += [p - nn * .001 - s, p - nn * .001 + s, p + d * l]; ns += [nn, nn, (nn + d).normalized()]; fs.append((i, i + 1, i + 2))
    f = bpy.data.meshes.new('fur'); f.from_pydata(vs, [], fs); q = obj(f, m); q['fur'] = 1; f.normals_split_custom_set_from_vertices(ns); u = f.uv_layers.new(name='UVMap').data
    for p in f.polygons:
        a, b = random.random() * .97 + .01, random.random() * .12 + .01
        for i, l in enumerate(p.loop_indices): u[l].uv = (a + (i % 2) * .006, b + (i // 2) * .015)
    return q
def sub(o, k=1): md = o.modifiers.new('s', 'SUBSURF'); md.levels = md.render_levels = k; return o
def rumple(o, amp, scale, seed=0):
    for v in o.data.vertices: n = v.normal; v.co += n * noise.noise(v.co * scale + Vector((seed, 0, 0))) * amp
    return o
RIM = lambda r, h, t=.004: [(r, h - t), (r, h - t * .4), (r - t * .3, h), (r - t * .7, h), (r - t, h - t * .4), (r - t, h - t)]

# ---- The items, in the order the game numbers them ----
def mug():
    g = glaze('mug', (.52, .035, .03), .8, .12); u = glaze('clay', (.62, .52, .42), .9, .7)
    spin(g, curve([(0, .006), (.03, .006), (.036, .004), (.041, .006), (.045, .016), (.046, .03), (.0465, .09)], 5) + RIM(.0465, .105) + curve([(.0425, .09), (.042, .025), (.036, .013), (0, .012)], 5)); spin(u, [(.031, .006), (.031, .0005), (.035, 0), (.038, .0005), (.0405, .006)])
    pipe(g, [(.043, .086, 0), (.062, .089, 0), (.076, .073, 0), (.076, .047, 0), (.062, .029, 0), (.043, .031, 0)], [.0068, .006, .0056, .0056, .006, .0068], flat=1.5); return .105
def dish():
    w = glaze('china', (.80, .79, .76), .96, .08); n = N('band'); b = n.done(n.mix(n.noise(60), (.03, .07, .24), (.05, .11, .33)), .1)
    spin(w, curve([(0, .0045), (.055, .0045), (.0625, .004), (.063, 0), (.063, 0), (.067, 0), (.068, .004), (.09, .010), (.121, .022)], 5) + [(.1235, .0235), (.124, .025), (.1228, .0262), (.121, .0262)], 96); spin(b, [(.121, .0262), (.1165, .0246)], 96); spin(w, [(.1165, .0246), (.113, .0232)], 96); spin(b, [(.113, .0232), (.1115, .0226)], 96)
    spin(w, curve([(.1115, .0226), (.095, .0165), (.076, .0095), (.069, .0083), (0, .008)], 6), 96); return .026
def pan():
    n = N('iron'); h = n.op('ADD', n.noise(420, 3), n.op('MULTIPLY', n.noise(40, 5), .7)); iron = n.done(n.mix(n.noise(18, 6), (.012, .011, .011), (.045, .040, .037)), n.op('ADD', n.op('MULTIPLY', n.noise(12, 5), .3), .24), .35, h, .0007)
    spin(iron, curve([(0, 0), (.115, 0), (.115, 0), (.128, .004), (.142, .022), (.154, .046)], 5) + [(.158, .0485), (.1585, .051), (.156, .0525), (.152, .0515)] + curve([(.149, .046), (.137, .022), (.124, .0085), (.112, .0065), (0, .0062)], 6), 96)
    loft(iron, [[(c * w * (1 + .15 * abs(s)), y + s * t, z) for c, s in ((math.cos(a), math.sin(a)) for a in np.linspace(0, TAU, 24, endpoint=False))] for z, w, t, y in ((.148, .030, .006, .043), (.165, .021, .0065, .045), (.19, .015, .0065, .048), (.25, .0155, .0075, .052), (.31, .0185, .008, .054), (.34, .0185, .0075, .054), (.352, .013, .005, .054))])
    ball(N('hole').done((.004, .004, .004), .9), 0, .0605, .335, .0075, (1, .25, 1.5)); return .06
def book(c):
    def f():
        n = N('cover'); weave_h = n.op('MULTIPLY', n.op('SINE', n.op('MULTIPLY', n.axis('x'), 2600)), n.op('SINE', n.op('MULTIPLY', n.axis('z'), 2600))); edge = n.noise(24, 6); cov = n.done(n.mix(n.ramp(edge, (.45, 0.), (.75, .5)), c, tuple(min(1, v * 1.5 + .05) for v in c)), .78, 0., weave_h, .00025)
        n = N('pages'); lines = n.op('SINE', n.op('MULTIPLY', n.axis('y'), 5200)); pages = n.done(n.mix(n.op('ADD', n.op('MULTIPLY', n.noise(1, 3, .6, n.at(20, 900, 20)), .9), .0), (.52, .44, .31), (.80, .74, .60)), .9, 0., lines, .0005); gold = metal('gold', (.72, .48, .16), .3, wear=.3)
        W, D, H = .165, .235, .045; box(cov, .003, .0018, 0, W, .0036, D, .0012, 3); box(cov, .003, H - .0018, 0, W, .0036, D, .0012, 3)
        sp = [(-W / 2 + .003 - .010 * math.cos(a), H / 2 + H / 2 * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 14)]; sp += [(x + .0032, H / 2 + (y - H / 2) * .86) for x, y in sp[::-1]]; plate_of(cov, sp, -D / 2, D / 2, .0004, 'xy')
        pg = [(W / 2 - .005 - .004 * math.cos(a), H / 2 + (H / 2 - .0037) * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 10)] + [(-W / 2 + .004, H - .0037), (-W / 2 + .004, .0037)]; plate_of(pages, pg, -D / 2 + .004, D / 2 - .004, .0003, 'xy')
        for z, w, h in ((-.05, .092, .010), (-.032, .064, .006), (.075, .05, .004)): box(gold, .006, H + .00005, z, w, .0006, h, .0002, 1)
        for z in (-.09, .09): box(gold, .006, H + .00005, z, .125, .0005, .0016, .0002, 1); box(gold, -W / 2 - .0068, H / 2, z, .0007, H * .6, .002, .0002, 1)
        return H
    return f
def cushion():
    def tint(n):
        d = n.op('ABSOLUTE', n.op('SINE', n.op('MULTIPLY', n.op('ADD', n.axis('x'), n.axis('z')), 34))); e = n.op('ABSOLUTE', n.op('SINE', n.op('MULTIPLY', n.op('SUBTRACT', n.axis('x'), n.axis('z')), 34))); k = n.op('MINIMUM', d, e); return n.ramp(n.op('ADD', k, n.op('MULTIPLY', n.noise(200), .05)), (.16, (.74, .66, .52)), (.20, (.46, .17, .10)))
    m = weave('linen', tint, 1500, .95, .0006); G = 40; vs, fs = [], []; W = .205
    for sgn in (1, -1):
        for i in range(G + 1):
            for j in range(G + 1):
                u, v = i / G * 2 - 1, j / G * 2 - 1; puff = ((1 - abs(u) ** 2.6) * (1 - abs(v) ** 2.6)) ** .52; pinch = 1 - .07 * (1 - abs(u)) ** 1 * abs(v) ** 6 - .0; p2 = 1 - .07 * (1 - abs(v)) * abs(u) ** 6
                wr = .006 * noise.noise(Vector((u * 2.2, v * 2.2, sgn * 3))) + .0035 * math.sin(9 * math.atan2(v, u) + 3 * sgn) * (max(abs(u), abs(v)) ** 5) ; vs.append(P(u * W * p2, .1 + sgn * (.092 * puff + wr * min(1, puff * 2.2)), v * W * pinch))
        o = 0 if sgn == 1 else (G + 1) ** 2
        for i in range(G):
            for j in range(G): a = o + i * (G + 1) + j; q = (a, a + 1, a + G + 2, a + G + 1); fs.append(q if sgn == 1 else q[::-1])
    me = bpy.data.meshes.new('c'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); obj(me, m)
    cord = weave('cord', (.72, .64, .5), 2600); e = []
    for k in range(4):
        for t in np.linspace(-1, 1, 14, endpoint=False): u, v = [(t, -1), (1, t), (-t, 1), (-1, -t)][k]; e.append((u * W * (1 - .07 * (1 - abs(v)) * abs(u) ** 6 if abs(u) == 1 else 1) * (1 - .07 * (1 - abs(v)) if abs(u) == 1 else 1), .1, v * W * (1 - .07 * (1 - abs(u)) if abs(v) == 1 else 1)))
    pipe(cord, e + [e[0]], .0042, 8); return .2
def lamp():
    g = glaze('jade', (.045, .20, .18), .55, .1, .5); br = metal('brass', (.74, .50, .20), .26); spin(br, [(0, 0), (.064, 0), (.066, .002), (.066, .010), (.063, .013), (.045, .014)]); spin(g, curve([(.045, .014), (.045, .014), (.058, .026), (.072, .062), (.066, .100), (.040, .135), (.022, .155), (.019, .17)], 7)); spin(br, [(.02, .168), (.021, .17), (.021, .178), (.012, .180), (.0095, .184), (.0095, .222), (.006, .224), (.006, .345), (0, .345)], 32)
    n = N('shade'); v = n.op('SINE', n.op('MULTIPLY', n.t.nodes.new('ShaderNodeMath').outputs[0], 1)); hh = n.axis('y'); lit = n.ramp(n.op('MULTIPLY', n.op('SUBTRACT', hh, .185), 6.0), (0., (.95, .55, .24)), (.45, (1., .72, .40)), (1., (.72, .36, .15))); sh = n.done((.66, .58, .44), .95, 0., n.noise(1, 4, .7, n.at(900, 60, 900)), .0006, lit)
    k = 56; w = lambda a, h, r: .0016 * math.sin(a * k); spin(sh, [(.128, .19), (.076, .345)], k * 6, .02, w); spin(sh, [(.1265, .19), (.0745, .345)], k * 6, .05, w, down=1); spin(weave('trim', (.5, .4, .26), 2400), [(.1292, .1885), (.1302, .19), (.129, .1955), (.1262, .1955), (.1262, .1885), (.1292, .1885)], 96); spin(weave('trim2', (.5, .4, .26), 2400), [(.0765, .3415), (.0785, .342), (.0768, .348), (.074, .348), (.074, .3415), (.0765, .3415)], 96); return .35
def vase():
    n = N('blue'); y = n.axis('y'); drip = n.op('ADD', y, n.op('MULTIPLY', n.noise(26, 3), .05)); c = n.ramp(n.op('MULTIPLY', drip, 3.6), (.06, (.30, .22, .15)), (.115, (.05, .10, .17)), (.4, (.035, .12, .26)), (.86, (.06, .17, .30)), (1., (.36, .33, .26))); g = n.done(n.mix(n.ramp(n.cells(180), (.1, .7), (.2, 0.)), c, (.02, .04, .08)), n.op('ADD', n.op('MULTIPLY', n.noise(30), .2), .06), 0., n.noise(22, 3), .002)
    w = lambda a, h, r: .0006 * math.sin(h * 900) if .03 < h < .2 else 0; spin(g, curve([(0, .003), (.045, .003), (.05, 0), (.056, .003), (.075, .035), (.0985, .095), (.088, .160), (.048, .208), (.037, .228), (.043, .254), (.055, .266)], 9) + [(.0565, .2685), (.0555, .271), (.0525, .2705)] + curve([(.05, .265), (.038, .25), (.032, .228), (.04, .205), (.07, .165), (0, .12)], 6), 80, 0, w); return .27
def toaster():
    st = metal('steel', (.60, .60, .59), .2, (8, 300, 8)); bk = plastic('black', (.018, .018, .02), .38); n = N('crumb'); dark = n.done((.01, .009, .008), .8)
    out = lambda k: [(math.copysign(abs(math.cos(a)) ** .42, math.cos(a)) * .085 * k, .105 + math.copysign(abs(math.sin(a)) ** .5, math.sin(a)) * (.088 * k)) for a in np.linspace(0, TAU, 56, endpoint=False)]
    loft(st, [[(x, y, z * k2) for z, y in out(k)] for x, k, k2 in ((-.128, .985, 1), (-.126, 1, 1), (.126, 1, 1), (.128, .985, 1))])
    for s in (-1, 1): loft(bk, [[(s * x, y, z) for z, y in out(k)] for x, k in ((.127, 1.0), (.129, 1.025), (.143, 1.025), (.148, 1.0), (.150, .95))])
    for z in (-.034, .034):
        box(bk, 0, .1925, z, .196, .006, .036, .003); box(dark, 0, .1955, z, .182, .002, .024, .0008, 1)
    n = N('crumbs'); br = n.done(n.mix(n.ramp(n.noise(70, 6, .7), (.35, 0.), (.65, 1.)), (.50, .24, .07), (.78, .52, .24)), .92, 0., n.op('SUBTRACT', n.noise(120, 5), n.cells(160)), .002); n = N('crust'); cr = n.done(n.mix(n.noise(30, 5), (.13, .045, .014), (.32, .14, .045)), .8, 0., n.noise(200), .001)
    for z, u, t in ((-.034, .0, .05), (.034, .006, -.03)):
        sl = [(-.058, .12), (.058, .12), (.058, .19), (.066, .205), (.067, .221), (.055, .234), (.03, .238), (0, .236), (-.03, .238), (-.055, .234), (-.067, .221), (-.066, .205), (-.058, .19)]; sl = [(a, b + u - .004) for a, b in curve(sl + [sl[0]], 3)[:-1]]; plate_of(cr, sl, z - .0068, z + .0068, .0025, 'xy'); plate_of(br, [(a * .93, (b - .18) * .945 + .18) for a, b in sl], z - .0073, z + .0073, .001, 'xy')
    box(dark, .1503, .115, 0, .002, .085, .010, .001, 1); box(bk, .160, .142, 0, .02, .014, .042, .005); k = spin(st, [(0, 0), (.0165, 0), (.0165, .010), (.0145, .013), (0, .0135)], 40); k.location = P(.149, .065, .045); k.rotation_euler = (0, math.pi / 2, 0)
    for x in (-.11, .11):
        for z in (-.055, .055): spin(bk, [(0, 0), (.011, 0), (.012, .003), (.012, .022), (0, .022)], 20, x=x, z=z)
    return .235
def kettle():
    n = N('enamel'); chip = n.ramp(n.noise(16, 8, .72), (.66, 0.), (.68, 1.)); c = n.mix(chip, n.mix(n.noise(6, 3), (.30, .013, .012), (.44, .025, .02)), (.02, .017, .015)); en = n.done(c, n.op('ADD', n.op('MULTIPLY', chip, .5), n.op('ADD', n.op('MULTIPLY', n.noise(22, 4), .1), .07)), 0., n.noise(11, 2), .002); st = metal('chrome', (.66, .65, .63), .16); wd = wood('grip', (.055, .022, .010), (.16, .07, .03), 'x', .4, 2)
    spin(en, curve([(0, .002), (.098, .002), (.098, .002), (.108, .005), (.116, .018), (.115, .05), (.103, .098), (.080, .135), (.058, .150)], 7) + [(.056, .1515), (.053, .1512)], 80); spin(st, [(.057, .1495), (.0585, .1505), (.0585, .153), (.055, .1545)], 64); spin(en, curve([(.054, .1535), (.045, .1625), (.022, .1695), (0, .171)], 6), 64); spin(st, [(0, .168), (.007, .17), (.0065, .177), (.004, .178)], 24); spin(wd, curve([(.005, .177), (.012, .181), (.0145, .189), (.010, .196), (0, .198)], 5), 28)
    pipe(en, [(.085, .062, 0), (.122, .078, 0), (.145, .108, 0), (.157, .142, 0), (.170, .152, 0)], [.026, .020, .0145, .0115, .0125], 24); pipe(N('inside').done((.01, .008, .008), .9), [(.1675, .1512, 0), (.1712, .1535, 0)], .0098, 20)
    a = [(-.088, .124, 0), (-.098, .16, 0), (-.085, .205, 0), (-.05, .234, 0)]; pipe(st, a, .0042, 12, 1.5); pipe(st, [(-x, y, z) for x, y, z in a], .0042, 12, 1.5); pipe(wd, [(-.052, .233, 0), (-.03, .2385, 0), (0, .24, 0), (.03, .2385, 0), (.052, .233, 0)], [.008, .0112, .0122, .0112, .008], 20)
    for s in (-1, 1): ball(st, s * .089, .122, 0, .0085, (.8, 1, 1.3), 16)
    return .245
def slipper():
    n = N('suede'); nap = n.noise(140, 5, .7); su = n.done(n.mix(n.noise(18, 6, .7), (.085, .045, .10), (.17, .095, .19)), .97, 0., n.op('ADD', nap, n.op('MULTIPLY', n.noise(30), .8)), .0016); n = N('rubber'); so = n.done(n.mix(n.noise(40), (.028, .024, .022), (.06, .052, .046)), .85, 0., n.op('SINE', n.op('MULTIPLY', n.axis('z'), 1400)), .0006); n = N('fleece'); fl = n.done(n.mix(n.noise(80, 4), (.52, .46, .36), (.82, .76, .64)), 1., 0., n.cells(320), .004)
    def half(t):   # half width along the foot; heel at t = 0
        return .036 + .010 * math.sin(max(0, t - .25) / .75 * math.pi) * 1.25 if False else (.0335 * min(1, (t / .1) ** .5) if t < .1 else .0335 + .0135 * math.sin(min(1, (t - .1) / .62) * math.pi / 2) if t < .72 else .047 * max(0, 1 - ((t - .72) / .28) ** 2.3) ** .5)
    L = .265; ts = [.004, .015, .035, .065, .1] + list(np.linspace(.15, .9, 18)) + [.94, .97, .988, .997]; z = lambda t: .13 - t * L if False else -.13 + (1 - t) * L; bend = lambda t: .006 * math.sin(t * math.pi) * 1
    ring = lambda t, k, h0, h1, p=.35: [(bend(t) + math.copysign(abs(math.cos(a)) ** p, math.cos(a)) * half(t) * k, (h0 + h1) / 2 + math.copysign(abs(math.sin(a)) ** p, math.sin(a)) * (h1 - h0) / 2, z(t)) for a in np.linspace(0, TAU, 36, endpoint=False)]
    loft(so, [ring(t, 1.03, 0, .014, .5) for t in ts]); loft(fl, [ring(t, .93, .010, .020, .6) for t in ts])
    ups = [t for t in ts if t >= .42]; top = lambda t: .070 - .045 * max(0, (t - .5) / .5) ** 1.7 + .006 * min(1, (t - .42) / .1)
    def arch(t, k, d): return [(bend(t) + math.cos(a) * half(t) * k * (1 if math.sin(a) < .5 else 1), .010 + max(0, math.sin(a)) ** .8 * (top(t) - .010 - d), z(t)) for a in np.linspace(-.05, math.pi + .05, 26)]
    A, B = [arch(t, 1.06, 0) for t in ups], [arch(t, .96, .005) for t in ups]; n_ = 26; vs = [P(*p) for r in A + B for p in r]; m_ = len(ups); fs = []
    for i in range(m_ - 1):
        for j in range(n_ - 1): fs += [(i * n_ + j, i * n_ + j + 1, (i + 1) * n_ + j + 1, (i + 1) * n_ + j), ((m_ + i) * n_ + j, (m_ + i + 1) * n_ + j, (m_ + i + 1) * n_ + j + 1, (m_ + i) * n_ + j + 1)]
    fs += [(j, m_ * n_ + j, m_ * n_ + j + 1, j + 1) for j in range(n_ - 1)]; me = bpy.data.meshes.new('u'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); obj(me, su)
    rim = pipe(fl, [p for p in arch(.425, 1.03, .001)][1:-1:2], .0085, 12); fu = N('tuft').done((.80, .74, .62), 1.); tufts(rim, fu, 1400, .0065, .0010, 1); return .08
def remote():
    bk = plastic('body', (.014, .014, .016), .45); rb = plastic('keys', (.075, .075, .08), .75); rd = plastic('red', (.42, .02, .015), .5); gr = plastic('grey', (.32, .32, .33), .6); gl = N('ir').done((.02, .004, .01), .06)
    loft(bk, [[(math.copysign(abs(math.cos(a)) ** .5, math.cos(a)) * .0235 * w, .0105 + math.copysign(abs(math.sin(a)) ** .62, math.sin(a)) * .0095 * h + (.0012 if math.sin(a) > 0 else 0), z) for a in np.linspace(0, TAU, 40, endpoint=False)] for z, w, h in ((-.0895, .86, .55), (-.088, .95, .8), (-.083, 1, .95), (-.03, .98, 1), (.03, .96, 1.06), (.083, .98, 1), (.088, .93, .8), (.0895, .85, .55))]); box(gl, 0, .011, -.0892, .022, .007, .003, .0012)
    t = .0205; key = lambda m, x, z, r=.0042, sx=1.25: spin(m, [(0, .0032), (r * .75, .0031), (r, .002), (r, -.003)], 18, down=1, x=x, y=t, z=z).__setattr__('scale', (sx, 1, 1)); key(rd, -.013, -.074, .0045, 1)
    for i in range(12): key(rb, (i % 3 - 1) * .0135, -.054 + (i // 3) * .0115)
    ro = spin(gr, [(.0085, .001), (.009, .003), (.0145, .003), (.0152, .0015), (.0152, -.003)], 36, y=t, z=.012); key(rb, 0, .012, .0068, 1)
    for x in (-.013, .013): box(rb, x, t + .001, .042, .0085, .006, .022, .003)
    for i, m in enumerate((rd, plastic('gn', (.03, .22, .06), .5), plastic('ye', (.5, .34, .03), .5), plastic('bu', (.03, .09, .34), .5))): box(m, (i - 1.5) * .0098, t + .0005, .064, .0075, .0045, .0045, .0015)
    return .024
def plant():
    n = N('terra'); y = n.axis('y'); salt = n.op('MULTIPLY', n.ramp(n.noise(14, 6, .7), (.42, 0.), (.7, 1.)), .6); tc = n.done(n.mix(salt, n.mix(n.noise(8, 4), (.34, .115, .05), (.50, .20, .095)), (.62, .50, .40)), .92, 0., n.op('ADD', n.noise(160, 4), n.op('MULTIPLY', n.op('SINE', n.op('MULTIPLY', y, 900)), .15)), .0008); n = N('soil'); so = n.done(n.mix(n.cells(130), (.05, .028, .016), (.012, .008, .005)), 1., 0., n.op('SUBTRACT', n.noise(90), n.cells(120)), .006)
    spin(tc, [(0, .004), (.012, .003), (.05, .003), (.053, 0), (.060, 0), (.062, .003), (.084, .092), (.085, .0935), (.0905, .0935), (.0925, .096), (.0955, .128), (.0945, .131), (.0875, .131), (.0862, .128), (.083, .110)], 72); o = spin(so, [(.084, .115), (.06, .119), (.03, .121), (0, .122)], 40, .008); rumple(o, .008, 60)
    def leaf_mat(name, a, b): n = N(name); return n.done(n.mix(n.ramp(n.noise(1, 5, .6, n.at(90, 26, 90), 1.2), (.40, 0.), (.56, 1.)), a, b), n.op('ADD', n.op('MULTIPLY', n.noise(40), .15), .3), 0., n.noise(1, 3, .6, n.at(300, 20, 300)), .0006)
    lm = [leaf_mat('leafa', (.018, .075, .022), (.10, .20, .07)), leaf_mat('leafb', (.022, .09, .03), (.14, .25, .09))]; ed = N('edge').done((.42, .40, .12), .45); random.seed(3)
    for i in range(15):   # sansevieria: stiff blades with pale edges
        a = i * 2.4 + random.uniform(-.3, .3); r0 = .008 + .036 * (i / 15) ** .5; H = random.uniform(.17, .235) * (1 - .22 * i / 15); W = random.uniform(.0145, .020); tilt = .05 + .32 * i / 15; tw = random.uniform(-.7, .7); bx, bz = math.cos(a) * r0, math.sin(a) * r0; rows = 14; body, rims = [], [[], []]
        for k in range(rows + 1):
            t = k / rows; w = W * (.62 + .9 * t * (1 - t) * 1.6) * (1 - t ** 5) ** .6 + .0004; q = a + math.pi / 2 + tw * t; out = tilt * H * t ** 1.5; cx, cy, cz = bx + math.cos(a) * out, .112 + H * t * (1 - .1 * tilt * t), bz + math.sin(a) * out
            for s in (-1, -.93, -.5, 0, .5, .93, 1): body.append((cx + math.cos(q) * w * s - math.cos(q + math.pi / 2) * -.35 * w * s * s, cy, cz + math.sin(q) * w * s - math.sin(q + math.pi / 2) * -.35 * w * s * s))
        for m, cols in ((lm[i % 2], (1, 2, 3, 4)), (ed, (0, 5))):
            me = bpy.data.meshes.new('v'); me.from_pydata([P(*p) for p in body], [], [(k * 7 + j, k * 7 + j + 1, k * 7 + j + 8, k * 7 + j + 7) for k in range(rows) for j in cols]); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(me); bm.free(); obj(me, m)
    return .36
def saucepan():
    st = metal('pansteel', (.60, .60, .59), .17, (10, 260, 10)); ins = metal('inside', (.52, .52, .51), .3, (160, 160, 160), .25); bk = plastic('bakelite', (.012, .011, .011), .3)
    spin(st, curve([(0, .001), (.098, .001), (.098, .001), (.103, .003), (.106, .010), (.106, .010), (.106, .112)], 5) + [(.1085, .116), (.111, .118), (.1115, .120), (.109, .1212), (.1045, .1195), (.104, .116)], 96); spin(ins, [(.104, .116), (.104, .020), (.101, .010), (.094, .0055), (.05, .005), (0, .005)], 96, .012); spin(st, [(.107, .012), (.1075, .013), (.1075, .030), (.107, .031)], 96)
    ell = lambda z, w, h, y: [(math.cos(a) * w, y + math.sin(a) * h, z) for a in np.linspace(0, TAU, 24, endpoint=False)]; loft(st, [ell(.103, .020, .012, .092), (ell(.115, .015, .008, .095)), ell(.142, .011, .007, .102)]); loft(bk, [ell(*q) for q in ((.138, .0095, .0065, .101), (.140, .0125, .0085, .1015), (.17, .0135, .009, .107), (.22, .0125, .0095, .114), (.27, .0145, .0095, .118), (.292, .0135, .0085, .1185), (.300, .008, .005, .1185))])
    for x in (-.009, .009): ball(st, x, .092, .1025, .004, n=12)
    return .125
def pin():
    w = wood('beech', (.44, .25, .11), (.70, .49, .28), 'x', .5); d = wood('handle', (.26, .12, .05), (.46, .25, .12), 'x', .4, 2); br = metal('ferrule', (.72, .52, .24), .3)
    for m, pts in ((w, [(0, -.125), (.031, -.125), (.0335, -.123), (.0345, -.119), (.035, -.06), (.0352, 0), (.035, .06), (.0345, .119), (.0335, .123), (.031, .125), (0, .125)]), (br, [(.007, .124), (.010, .125), (.010, .131), (.006, .132)]), (br, [(.007, -.124), (.010, -.125), (.010, -.131), (.006, -.132)]), (d, curve([(0, .131), (.009, .131), (.012, .136), (.0165, .158), (.0155, .185), (.0125, .204), (.007, .211), (0, .212)], 5)), (d, curve([(0, -.131), (.009, -.131), (.012, -.136), (.0165, -.158), (.0155, -.185), (.0125, -.204), (.007, -.211), (0, -.212)], 5))): spin(m, pts, 48, .02 if m == w else 0, y=.0352, rot=(0, math.pi / 2, 0), down=pts[0][1] < 0 and m != w)
    return .07
def baguette():
    n = N('bread'); big, sm = n.noise(9, 5, .6), n.noise(90, 5, .7); c = n.ramp(n.op('ADD', n.op('MULTIPLY', big, .55), n.op('MULTIPLY', sm, .45)), (.30, (.17, .055, .014)), (.46, (.40, .165, .045)), (.60, (.58, .30, .10)), (.75, (.74, .50, .24))); flour = n.ramp(n.noise(45, 6, .75), (.60, 0.), (.74, .7)); cr = n.done(n.mix(flour, c, (.80, .74, .64)), n.op('ADD', n.op('MULTIPLY', sm, .3), .5), 0., n.op('ADD', sm, n.op('MULTIPLY', n.noise(260), .5)), .003)
    n = N('crumb2'); inn = n.done(n.mix(n.noise(60, 5), (.60, .34, .12), (.82, .62, .36)), .95, 0., n.op('SUBTRACT', n.noise(110, 5), n.cells(200)), .004); n_, rows = 48, 150; vs, fs, mats_ = [], [], []; L = .5
    cuts = [-.17, -.085, 0, .085, .17]
    def cut(x, a):   # slanted slashes across the top
        top = math.cos(a); u = min((abs((x - c0) * 1.0 - math.sin(a) * .045) for c0 in cuts)); return max(0, 1 - (u / .014) ** 2) * max(0, min(1, (top - .15) * 2.2))
    for i in range(rows + 1):
        t = i / rows * 2 - 1; r = .036 * max(0.0004, 1 - abs(t) ** 5) ** .5 * (1 + .05 * noise.noise(Vector((t * 5, 0, 0)))); x = t * L / 2
        for j in range(n_): a = TAU * j / n_; k = cut(x, a); lip = max(0, 1 - ((min((abs((x - c0) - math.sin(a) * .045) for c0 in cuts)) - .018) / .006) ** 2) * max(0, min(1, (math.cos(a) - .15) * 2)); rr = r * (1 + .03 * noise.noise(Vector((x * 40, math.cos(a), math.sin(a)))) - .16 * k + .10 * lip); vs.append(P(x, .033 + math.cos(a) * rr * (.94 if math.cos(a) > 0 else .86), math.sin(a) * rr * 1.12))
    me = bpy.data.meshes.new('g'); F = [(i * n_ + j, i * n_ + (j + 1) % n_, (i + 1) * n_ + (j + 1) % n_, (i + 1) * n_ + j) for i in range(rows) for j in range(n_)]; me.from_pydata(vs, [], F); o = obj(me, cr); me.materials.append(inn)
    for p in me.polygons:
        i, j = divmod(p.index, n_); p.material_index = 1 if cut((i / rows * 2 - 1) * L / 2, TAU * (j + .5) / n_) > .45 else 0
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return .07
def bottle():
    n = N('glass'); gl = n.done(n.mix(n.ramp(n.op('MULTIPLY', n.axis('y'), 3.4), (.0, .7), (.12, .2), (1., 0.)), (.012, .035, .012), (.004, .012, .005)), n.op('ADD', n.op('MULTIPLY', n.noise(20, 5), .08), .015), 0., n.noise(12, 2), .0008); n = N('foil'); fo = n.done(n.mix(n.noise(30), (.10, .006, .016), (.20, .014, .03)), .32, .6, n.noise(1, 4, .7, n.at(260, 30, 260)), .0012)
    from PIL import Image, ImageDraw, ImageFont
    W, H = 1024, 512; im = Image.new('RGB', (W, H), (226, 214, 188)); d = ImageDraw.Draw(im); F = lambda s, b='Serif-Bold': ImageFont.truetype(f'/usr/share/fonts/truetype/dejavu/DejaVu{b}.ttf', s)
    for q in (18, 26): d.rectangle((256 + q, q, 768 - q, H - q), outline=(120, 30, 34), width=3)
    for y, t, s, c in ((70, 'CHÂTEAU', 40, (60, 40, 30)), (125, 'DISPUTE', 72, (110, 22, 30)), (240, 'Grand Vin de Cuisine', 30, (60, 40, 30)), (385, '2019', 52, (60, 40, 30))): f = F(s); d.text((512 - d.textlength(t, font=f) / 2, y), t, font=f, fill=c)
    d.polygon([(452, 360), (482, 305), (512, 335), (542, 305), (572, 360)], outline=(110, 22, 30), width=4); im.save('/tmp/assets/th/label.png')
    spin(gl, curve([(0, .012), (.02, .010), (.034, .002), (.0375, 0), (.0405, .003), (.0415, .010), (.0415, .010), (.0415, .165), (.0405, .182), (.030, .206), (.0185, .222), (.0148, .240), (.0142, .285)], 6) + [(.0162, .286), (.0165, .2885), (.0162, .296), (.0145, .2985), (.0115, .2985), (.011, .27)], 64); spin(fo, [(.0152, .238), (.0156, .2385), (.0152, .284), (.0171, .286), (.0174, .2885), (.0171, .2965), (.015, .2996), (0, .3)], 48)
    n = N('label'); a = n.t.nodes.new('ShaderNodeMath'); a.operation = 'ARCTAN2'; n.put(n.axis('x'), a.inputs[0]); n.put(n.op('MULTIPLY', n.axis('z'), -1.), a.inputs[1]); cb = n.t.nodes.new('ShaderNodeCombineXYZ'); n.put(n.op('ADD', n.op('MULTIPLY', a.outputs[0], 1 / TAU), .5), cb.inputs[0]); n.put(n.op('MULTIPLY', n.op('SUBTRACT', n.axis('y'), .045), 1 / .095), cb.inputs[1]); i = n.t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load('/tmp/assets/th/label.png'); n.put(cb.outputs[0], i.inputs[0]); lb = n.done(n.mix(n.op('MULTIPLY', n.noise(12, 6), .25), i.outputs[0], (.45, .36, .24)), .85, 0., n.noise(300), .0003)
    spin(lb, [(.04155, .0445), (.0418, .045), (.0418, .140), (.04155, .1405)], 64); return .3
def clock():
    from PIL import Image, ImageDraw, ImageFont
    W = 1024; im = Image.new('RGB', (W, W), (232, 224, 204)); d = ImageDraw.Draw(im); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 92); K = (28, 24, 22)
    for i in range(60): a = i * TAU / 60; r = 452; q = 415 if i % 5 == 0 else 436; d.line([(512 + math.sin(a) * q, 512 - math.cos(a) * q), (512 + math.sin(a) * r, 512 - math.cos(a) * r)], fill=K, width=12 if i % 5 == 0 else 5)
    for i in range(1, 13): a = i * TAU / 12; t = str(i); b = d.textbbox((0, 0), t, font=f); d.text((512 + math.sin(a) * 340 - (b[0] + b[2]) / 2, 512 - math.cos(a) * 340 - (b[1] + b[3]) / 2), t, font=f, fill=K)
    im.save('/tmp/assets/th/face.png'); en = glaze('casing', (.36, .03, .025), .7, .16); br = metal('brass2', (.76, .53, .22), .2); bk = plastic('hands', (.012, .012, .012), .35); n = N('face'); fc = n.done(n.mix(n.op('MULTIPLY', n.noise(10, 5), .3), n.image('/tmp/assets/th/face.png', .222, .222, .5, .5 - .14 / .222), (.52, .42, .26)), .5, 0., None); Y = .14; R90 = (math.pi / 2, 0, 0)
    spin(en, curve([(0, -.030), (.095, -.030), (.095, -.030), (.120, -.026), (.127, -.012), (.127, .012), (.124, .024)], 5), 80, y=Y, rot=R90); spin(br, [(.124, .022), (.128, .024), (.129, .028), (.126, .032), (.119, .0325), (.113, .029), (.111, .024)], 80, y=Y, rot=R90); spin(fc, [(.1125, .0235), (0, .0235)], 80, y=Y, rot=R90)
    for ang, l, w, z in ((-.89, .055, .0055, .0255), (.44, .088, .004, .0275)): q = [(-w * .5, -.014), (w * .5, -.014), (w * .8, l * .6), (0, l), (-w * .8, l * .6)]; plate_of(bk, [(a * math.cos(ang) + b * math.sin(ang), Y - a * math.sin(ang) + b * math.cos(ang)) for a, b in q], z, z + .0012, .0003, 'xy')
    spin(br, [(0, .030), (.004, .030), (.006, .028), (.006, .023)], 20, y=Y, rot=R90, down=1)
    for s in (-1, 1): e = (0, s * .52, 0); c = P(s * .070, .262, 0); q = spin(br, curve([(0, .034), (.020, .031), (.036, .018), (.042, 0), (.0425, -.002)], 6) + [(.0405, -.002), (.036, .012), (0, .028)], 40, down=1); q.location = c; q.rotation_euler = e; pipe(br, [(s * .058, .244, 0), (s * .072, .27, 0)], .004, 10); pipe(br, [(s * .062, .032, 0), (s * .074, .010, 0), (s * .078, .002, 0)], [.0065, .0055, .007], 14); ball(br, s * .078, .0065, 0, .0075, n=14)
    pipe(br, [(0, .262, 0), (0, .292, 0)], .0025, 10); box(br, 0, .292, 0, .022, .010, .010, .003); pipe(br, [(-.05, .288, 0), (-.03, .312, 0), (0, .320, 0), (.03, .312, 0), (.05, .288, 0)], .003, 10); return .32
def teddy():
    mb = bpy.data.metaballs.new('t'); mb.resolution = .012; mb.threshold = .35; o = bpy.data.objects.new('t', mb); S.collection.objects.link(o)
    for x, y, z, r, s in ((0, .105, 0, .098, (1, 1.12, .92)), (0, .24, .005, .086, (1.05, .95, .95)), (0, .222, .062, .045, (1.1, .8, .9)), (-.062, .305, -.006, .036, (1, 1, .5)), (.062, .305, -.006, .036, (1, 1, .5))): e = mb.elements.new(); e.type = 'ELLIPSOID'; e.co = P(x, y, z); e.radius = r * 1.45; e.size_x, e.size_y, e.size_z = s[0], s[2], s[1]
    for s in (-1, 1):
        for k in range(5): t = k / 4; e = mb.elements.new(); e.co = P(s * (.078 + .055 * t), .165 - .075 * t, .012 + .055 * t); e.radius = (.040 + .004 * t) * 1.4
        for k in range(5): t = k / 4; e = mb.elements.new(); e.co = P(s * (.045 + .040 * t), .045, .035 + .085 * t); e.radius = (.046 + .002 * t) * 1.4
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); me.materials.clear(); ys = [v.co.z for v in me.vertices]; lo, hi = min(ys), max(ys); k = .345 / (hi - lo)
    for v in me.vertices: v.co = Vector((v.co.x * k, v.co.y * k, (v.co.z - lo) * k))
    n = N('plush'); pl = n.done(n.mix(n.noise(120, 4), (.16, .075, .032), (.34, .18, .085)), 1., 0., n.noise(260, 4), .004); b = obj(me, pl); me.update(); n = N('hair'); ha = n.done(n.mix(n.noise(90, 3), (.23, .115, .05), (.50, .29, .15)), 1.)
    front = max(v.co.y * -1 for v in me.vertices if abs(v.co.x) < .02 and .19 < v.co.z < .24); er = [v.co for v in me.vertices if .245 < v.co.z < .262 and abs(abs(v.co.x) - .03) < .008]; ez = max(-c.y for c in er)
    tufts(b, ha, 9000, .0075, .0013, .9); bk = plastic('eye', (.006, .005, .005), .08); no = plastic('nose', (.02, .012, .010), .5)
    for s in (-1, 1): ball(bk, s * .03, .254, ez + .001, .0085, n=16)
    ball(no, 0, .226, front + .002, .0125, (1.25, .8, .7), 18); pipe(no, [(0, .218, front + .003), (0, .207, front + .003)], .0013, 8); pipe(no, [(-.013, .201, front - .002), (-.006, .2035, front + .002), (0, .207, front + .003), (.006, .2035, front + .002), (.013, .201, front - .002)], .0013, 8)
    n = N('bow'); red = weave('ribbon', (.40, .03, .035), 2400, .7); ys = .182; rr = max(abs(v.co.x) for v in me.vertices if abs(v.co.z - ys) < .008 and -v.co.y < .02) ; pipe(red, [(math.cos(a) * min(rr, .085) * 1.02, ys, math.sin(a) * .074 + .004) for a in np.linspace(0, TAU, 17)], .0055, 8, 1.6)
    for s in (-1, 1): pipe(red, [(0, ys - .002, .082), (s * .022, ys + .012, .087), (s * .038, ys + .004, .084), (s * .026, ys - .012, .087), (0, ys - .002, .084)], [.003, .008, .009, .008, .003], 10, .5); pipe(red, [(0, ys - .004, .084), (s * .012, ys - .028, .088), (s * .020, ys - .046, .086)], [.004, .007, .008], 10, .3)
    ball(red, 0, ys - .001, .087, .0085, n=14); return .35
MAKE = [('0', mug), ('1', dish), ('2', pan), ('3_0', book((.30, .055, .03))), ('3_1', book((.03, .07, .19))), ('3_2', book((.44, .27, .05))), ('3_3', book((.05, .12, .075))), ('4', cushion), ('5', lamp), ('6', vase), ('7', toaster), ('8', kettle), ('9', slipper), ('10', remote), ('11', plant), ('12', saucepan), ('13', pin), ('14', baguette), ('15', bottle), ('16', clock), ('17', teddy)]

def bake(o, size, kind, samples):
    img = bpy.data.images.new('b', size, size, float_buffer=kind == 'AO', is_data=kind != 'color'); img.colorspace_settings.name = 'sRGB' if kind == 'color' else 'Non-Color'; S.cycles.samples = samples; tmp = []
    for m in {s.material for s in o.material_slots}:
        n, col, rough, met, b, out, e, glow = INFO[m.name]; i = n.t.nodes.new('ShaderNodeTexImage'); i.image = img; n.t.nodes.active = i; tmp.append((n, i))
        for l in list(e.inputs[0].links): n.t.links.remove(l)
        if kind in ('color', 'rm', 'glow'):
            if kind == 'color': n.put(col, e.inputs[0])
            elif kind == 'glow': n.put(glow if glow is not None else (0, 0, 0), e.inputs[0])
            else: c = n.t.nodes.new('ShaderNodeCombineColor'); c.inputs[0].default_value = 1; n.put(rough, c.inputs[1]); n.put(met, c.inputs[2]); n.put(c.outputs[0], e.inputs[0])
            n.t.links.new(e.outputs[0], out.inputs[0])
        else: n.t.links.new(b.outputs[0], out.inputs[0])
    bpy.ops.object.bake(type={'AO': 'AO', 'normal': 'NORMAL'}.get(kind, 'EMIT'), margin=8, use_clear=True)
    px = np.empty(size * size * 4, 'f'); img.pixels.foreach_get(px)
    for n, i in tmp: n.t.nodes.remove(i)
    bpy.data.images.remove(img); return px.reshape(size, size, 4)[::-1, :, :3].copy()

from PIL import Image
for name, make in MAKE:
    if ONLY and int(name.split('_')[0]) not in ONLY: continue
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(); random.seed(7); tall = make()
    os_ = [o for o in S.collection.objects if o.type == 'MESH' and 'fur' not in o]; furs = [o for o in S.collection.objects if 'fur' in o]; bpy.context.view_layer.update()
    for o in os_: o.select_set(True)
    for f in furs: f.select_set(False); f.hide_render = True
    bpy.context.view_layer.objects.active = os_[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.name = 'k' + name
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=3 / SIZE, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    if furs:   # the bottom of the texture is kept for the hairs
        for l in o.data.uv_layers[0].data: l.uv = (l.uv.x, .17 + l.uv.y * .83)
    col, rm, nor = bake(o, SIZE, 'color', 1), bake(o, SIZE, 'rm', 1), bake(o, SIZE, 'normal', 4)
    S.world.light_settings.distance = .12; ao = bake(o, SIZE, 'AO', 48)[..., 0]
    try: import cv2; ao = cv2.bilateralFilter(cv2.medianBlur(ao.astype('f4'), 3), 7, .25, 2.5)
    except ImportError: pass
    if furs:
        k = int(SIZE * .16); rg = np.random.default_rng(1); c = np.array({'9': (.80, .74, .62), '17': (.36, .195, .095)}[name]); v = rg.uniform(.62, 1.25, (1, SIZE)); v = (v + np.roll(v, 1, 1)) / 2; lin = np.clip(c * v[..., None], 0, 1) * np.linspace(1.1, .7, k)[:, None, None]
        col[-k:] = np.where(lin <= .0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - .055); rm[-k:] = (1, 1, 0); nor[-k:] = (.5, .5, 1); ao[-k:] = 1
    save = lambda a, k, q: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(f'{OUT}/{name}_{k}.jpg', quality=q, subsampling=0 if k == 'n' else 2)
    save(col * (.55 + .45 * ao[..., None]), 'c', 88); rm[..., 0] = ao; save(rm, 'r', 84); save(nor, 'n', 86)
    if any(INFO[s.material.name][7] is not None for s in o.material_slots): save(bake(o, SIZE, 'glow', 1), 'e', 85)
    if furs:
        for f in furs: f.select_set(True)
        o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    m = bpy.data.materials.new('out' + name); me = o.data; me.materials.clear(); me.materials.append(m)
    for p in me.polygons: p.material_index = 0
    o['tall'] = tall; b = o.dimensions; print('ITEM', name, make.__name__, 'verts', len(me.vertices), 'tall', tall, 'size', [round(v, 3) for v in (b.x, b.z, b.y)], flush=True)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', use_selection=True, export_yup=True, export_extras=True, export_materials='NONE')
