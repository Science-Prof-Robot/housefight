"""Rocketbox avatar (MIT) to a small GLB: 1024px textures, plain skin."""
import bpy, sys, math
name, code, out = sys.argv[-3:]
D = f'/tmp/assets/rb/Assets/Avatars/Adults/{name}'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=f'{D}/Export/{name}.fbx')
import os
for m in bpy.data.materials:
    part = 'head' if 'head' in m.name else 'opacity' if 'opac' in m.name else 'body'
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); b = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0], o.inputs[0]); b.inputs['Roughness'].default_value = .62 if part == 'head' else .85
    m.name = part
    def tex(kind, data):
        f = f'{D}/Textures/{code}_{part}_{kind}.tga'
        if not os.path.exists(f): return None
        i = bpy.data.images.load(f); i.scale(1024, 1024); 
        if data: i.colorspace_settings.name = 'Non-Color'
        n = t.nodes.new('ShaderNodeTexImage'); n.image = i; return n
    c = tex('color', 0); t.links.new(c.outputs[0], b.inputs['Base Color'])
    if part == 'opacity': t.links.new(c.outputs[1], b.inputs['Alpha'])
    n = tex('normal', 1)
    if n: k = t.nodes.new('ShaderNodeNormalMap'); t.links.new(n.outputs[0], k.inputs['Color']); t.links.new(k.outputs[0], b.inputs['Normal'])
for o in list(bpy.data.objects):
    if o.type == 'EMPTY': bpy.data.objects.remove(o)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
print([ (o.name, [m.name for m in o.data.materials]) for o in bpy.data.objects if o.type=='MESH'])
bpy.ops.export_scene.gltf(filepath=out, export_image_format='AUTO' if 0 else 'JPEG', export_jpeg_quality=88, export_animations=False, export_yup=True)
