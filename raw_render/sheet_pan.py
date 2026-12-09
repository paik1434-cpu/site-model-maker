# PAN 홈 카드3용: 판(600x400) 위에 층 조각이 빽빽이 배치된 레이저 컷 결과물 렌더
# blender -b --python sheet_pan.py -- <out.png> <W> <H> <samples>
import bpy, sys, os, math
from mathutils import Vector
out, RW, RH, SAMP = sys.argv[sys.argv.index('--')+1], *map(int, sys.argv[sys.argv.index('--')+2:sys.argv.index('--')+5])
D = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.join(D, 'hill.glb'))
mdf = [o for o in sc.objects if o.type=='MESH' and o.active_material and o.active_material.name.startswith('MDF')]
for o in [o for o in sc.objects if o not in mdf]: bpy.data.objects.remove(o, do_unlink=True)
bpy.context.view_layer.update()
# 월드 변환 굳히기
for o in mdf:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
bpy.ops.object.select_all(action='DESELECT')
for o in mdf: o.select_set(True)
bpy.context.view_layer.objects.active = mdf[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
def bb(o):
    ps = [o.matrix_world @ Vector(c) for c in o.bound_box]; return Vector((min(p.x for p in ps), min(p.y for p in ps), min(p.z for p in ps))), Vector((max(p.x for p in ps), max(p.y for p in ps), max(p.z for p in ps)))
# 큰 건 빼고(판 한 장에 못 담음) 쓸 만한 조각을 큰 순서로 선반 배치
cand = sorted([o for o in mdf if (bb(o)[1]-bb(o)[0]).x < 300 and (bb(o)[1]-bb(o)[0]).y < 200], key=lambda o: -(bb(o)[1]-bb(o)[0]).y)
SW, SH, G = 600, 400, 8
x = y = rowh = 0; placed = []
for o in cand:
    lo, hi = bb(o); w, h = hi.x-lo.x, hi.y-lo.y
    if x + w > SW - 16: x = 0; y += rowh + G; rowh = 0
    if y + h > SH - 16: continue
    o.location += Vector((8 + x - lo.x - SW/2, 8 + y - lo.y - SH/2, -lo.z)); x += w + G; rowh = max(rowh, h); placed.append(o)
bpy.context.view_layer.update()
print('placed', len(placed))
for o in mdf:
    if o not in placed: bpy.data.objects.remove(o, do_unlink=True)
# 재료
def principled(m):
    m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    o = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], o.inputs[0]); return nt, b
m = bpy.data.materials.new('MDF'); nt, bs = principled(m); N, L = nt.nodes, nt.links
tc = N.new('ShaderNodeTexCoord'); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .9; nz.inputs['Detail'].default_value = 8
L.new(tc.outputs['Object'], nz.inputs['Vector'])
rp = N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (.50,.27,.12,1); rp.color_ramp.elements[1].color = (.66,.38,.18,1); rp.color_ramp.elements[0].position=.35; rp.color_ramp.elements[1].position=.7
L.new(nz.outputs['Fac'], rp.inputs['Fac'])
geo = N.new('ShaderNodeNewGeometry'); ns = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], ns.inputs[0])
tp = N.new('ShaderNodeMapRange'); L.new(ns.outputs['Z'], tp.inputs[0]); tp.inputs[1].default_value=.6; tp.inputs[2].default_value=.9
mx = N.new('ShaderNodeMix'); mx.data_type='RGBA'; L.new(tp.outputs[0], mx.inputs[0]); mx.inputs[6].default_value=(.07,.035,.02,1); L.new(rp.outputs[0], mx.inputs[7])  # 옆면=탄 갈색
L.new(mx.outputs[2], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value=.8
for o in placed:
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=False
# 레이저 베드(어두운 판) + 원판 윤곽
def box(name, sx, sy, sz, z, col, rough=.6):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0,0,z)); b = bpy.context.active_object; b.name=name; b.scale=(sx,sy,sz)
    mt = bpy.data.materials.new(name); n2, b2 = principled(mt); b2.inputs['Base Color'].default_value=col; b2.inputs['Roughness'].default_value=rough; b.data.materials.append(mt); return b
box('Bed', SW+120, SH+120, 6, -3.2, (.045,.045,.055,1), .5)
sheet = None
root = bpy.data.objects.new('ROOT', None); sc.collection.objects.link(root)
for o in list(sc.objects):
    if o is not root and o.type=='MESH': o.parent = root
root.scale = (.001,)*3; bpy.context.view_layer.update()
def area(nm, loc, e, sz, col):
    l = bpy.data.lights.new(nm,'AREA'); l.energy=e; l.size=sz; l.color=col; ob=bpy.data.objects.new(nm,l); sc.collection.objects.link(ob); ob.location=loc
    ob.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area('Key',(-.45,-.5,.9),16,.9,(1,.93,.84)); area('Fill',(.7,-.2,.5),4,1,(.8,.78,1)); area('Rim',(.1,.8,.5),9,.5,(.85,.82,1))
sc.world = bpy.data.worlds.new('W'); sc.world.use_nodes=True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(.03,.03,.04,1); bg.inputs[1].default_value=.5
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.lens=70; tgt=Vector((0,.01,0)); d=Vector((-.28,-.78,1.0)).normalized(); cam.location = tgt + d*1.35
cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.dof.use_dof=True; cam.data.dof.focus_distance=(tgt-cam.location).length; cam.data.dof.aperture_fstop=16
sc.render.engine='CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX','CUDA','HIP'):
        try:
            pr.compute_device_type=t; pr.get_devices()
            if any(x.type==t for x in pr.devices):
                for x in pr.devices: x.use=True
                sc.cycles.device='GPU'; break
        except Exception: pass
except Exception: pass
sc.cycles.samples=SAMP; sc.cycles.use_denoising=True
sc.render.film_transparent=True; sc.render.resolution_x, sc.render.resolution_y = RW, RH
sc.render.image_settings.color_mode='RGBA'
try: sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - High Contrast'; sc.view_settings.exposure=-.3
except Exception: pass
sc.render.filepath=out; bpy.ops.render.render(write_still=True); print('DONE')
