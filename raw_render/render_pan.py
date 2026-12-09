# PAN 홈 화면용 제품 렌더 (Blender 5.x, 백그라운드 실행)
# blender -b --python render_pan.py -- <name> <out.png> <W> <H> <samples> <view>
import bpy, sys, json, math, os
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
name, out, RW, RH, SAMP, VIEW = argv[0], argv[1], int(argv[2]), int(argv[3]), int(argv[4]), argv[5]
D = os.path.dirname(os.path.abspath(__file__))
info = json.load(open(os.path.join(D, name + '.json')))
minx, maxx, miny, maxy, minz, maxz = info['box']

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=os.path.join(D, name + '.glb'))
objs = [o for o in sc.objects if o.type == 'MESH']
S = 0.001  # mm -> m
root = bpy.data.objects.new('ROOT', None); sc.collection.objects.link(root)
for o in sc.objects:
    if o.parent is None and o is not root: o.parent = root
root.scale = (S, S, S)
bpy.context.view_layer.update()
EXP = float(os.environ.get('EXPLODE', 0)); YAW = math.radians(float(os.environ.get('YAW', 0)))
if EXP > 0:   # 층(판)을 높이에 비례해 위로 벌림 — 건물은 자기 층을 따라감
    zs = [min((o.matrix_world @ Vector(c)).z for c in o.bound_box) for o in objs]; z0 = min(zs); K = 2.2
    for o, zm in zip(objs, zs):
        mw = o.matrix_world.copy(); mw.translation.z += EXP * K * (zm - z0); o.parent = None; o.matrix_world = mw
    bpy.context.view_layer.update()

# ---------- 재료 ----------
def principled(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bs.outputs[0], out.inputs[0]); return nt, bs

def mdf_material():
    m = bpy.data.materials.new('PAN_MDF'); nt, bs = principled(m); L = nt.links; N = nt.nodes
    geo = N.new('ShaderNodeNewGeometry')
    # 나뭇결: 아주 고운 섬유판 느낌 (노이즈 2겹)
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 900.0; nz.inputs['Detail'].default_value = 8.0
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (0.50, 0.27, 0.12, 1); ramp.color_ramp.elements[1].color = (0.66, 0.38, 0.18, 1)
    ramp.color_ramp.elements[0].position = .35; ramp.color_ramp.elements[1].position = .7
    L.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    # 도로 각인 마스크: 세계 X,Y로 위에서 투영
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
    def mth(op, a, b):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    u = mth('DIVIDE', mth('SUBTRACT', mth('DIVIDE', sep.outputs['X'], S), minx), maxx - minx)
    zthree = mth('MULTIPLY', mth('DIVIDE', sep.outputs['Y'], S), -1.0)
    v = mth('SUBTRACT', 1.0, mth('DIVIDE', mth('SUBTRACT', zthree, minz), maxz - minz))
    cmb = N.new('ShaderNodeCombineXYZ'); L.new(u, cmb.inputs[0]); L.new(v, cmb.inputs[1])
    img = N.new('ShaderNodeTexImage'); img.image = bpy.data.images.load(os.path.join(D, name + '_roads.png')); img.image.colorspace_settings.name = 'Non-Color'; img.extension = 'CLIP'
    L.new(cmb.outputs[0], img.inputs[0])
    # 윗면만 (법선 Z) — 옆면은 레이저로 탄 짙은 갈색
    nsep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], nsep.inputs[0])
    top = N.new('ShaderNodeMapRange'); L.new(nsep.outputs['Z'], top.inputs[0]); top.inputs[1].default_value = .6; top.inputs[2].default_value = .9
    road = mth('MULTIPLY', img.outputs['Color'], top.outputs[0])
    burnt = N.new('ShaderNodeMix'); burnt.data_type = 'RGBA'; burnt.inputs[6].default_value = (0.20, 0.11, 0.06, 1)
    L.new(ramp.outputs[0], burnt.inputs[6])  # A = 나무 (윗면)
    burnt.inputs[7].default_value = (0.24, 0.13, 0.065, 1)  # B = 탄 옆면
    edge = mth('SUBTRACT', 1.0, top.outputs[0]); L.new(edge, burnt.inputs[0])
    eng = N.new('ShaderNodeMix'); eng.data_type = 'RGBA'; L.new(road, eng.inputs[0]); L.new(burnt.outputs[2], eng.inputs[6]); eng.inputs[7].default_value = (0.22, 0.12, 0.06, 1)
    L.new(eng.outputs[2], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = .82
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .08; L.new(nz.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs[0], bs.inputs['Normal'])
    return m

def mass_material():
    m = bpy.data.materials.new('PAN_MASS'); nt, bs = principled(m)
    bs.inputs['Base Color'].default_value = (0.70, 0.69, 0.66, 1); bs.inputs['Roughness'].default_value = .7
    try: bs.inputs['Subsurface Weight'].default_value = .08
    except Exception: pass
    return m

MDF, MASS = mdf_material(), mass_material()
for o in objs:
    nm = (o.active_material.name if o.active_material else '').upper()
    o.data.materials.clear(); o.data.materials.append(MASS if 'MASS' in nm or 'OTHER' in nm else MDF)
    for p in o.data.polygons: p.use_smooth = False

# ---------- 바닥(그림자만), 빛, 카메라 ----------
bpy.context.view_layer.update()
pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr = (lo + hi) / 2; size = max(hi.x - lo.x, hi.y - lo.y)
bpy.ops.mesh.primitive_plane_add(size=size * 8, location=(ctr.x, ctr.y, lo.z - 0.0005))
gp = bpy.context.active_object; gp.is_shadow_catcher = True

def area(nm, loc, energy, sz, col):
    l = bpy.data.lights.new(nm, 'AREA'); l.energy = energy; l.size = sz; l.color = col
    ob = bpy.data.objects.new(nm, l); sc.collection.objects.link(ob); ob.location = loc
    d = ctr - Vector(loc); ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return ob
r = size
area('Key', (ctr.x - r * 1.1, ctr.y - r * 0.9, ctr.z + r * 1.4), 14 * (r / .42) ** 2, r * 1.2, (1.0, .93, .84))
area('Fill', (ctr.x + r * 1.4, ctr.y - r * .6, ctr.z + r * .5), 3.5 * (r / .42) ** 2, r * 1.5, (.80, .78, 1.0))
area('Rim', (ctr.x + r * .3, ctr.y + r * 1.5, ctr.z + r * .9), 10 * (r / .42) ** 2, r * .8, (.85, .82, 1.0))
sc.world = bpy.data.worlds.new('W'); sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.035, .035, .045, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .6

cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
views = {'hero': (-.95, -1.25, .95, 70), 'low': (-1.2, -1.0, .45, 85), 'top': (-.25, -.55, 1.6, 60), 'close': (-.55, -.75, .45, 100)}
vx, vy, vz, fl = views.get(VIEW, views['hero'])
cam.data.lens = fl
tgt = ctr.copy(); tgt.z = lo.z + (hi.z - lo.z) * .3
c_, s_ = math.cos(YAW), math.sin(YAW); vx, vy = vx * c_ - vy * s_, vx * s_ + vy * c_
dirv = Vector((vx, vy, vz)).normalized()
# 화면에 꽉 차게 거리 맞추기
fov = 2 * math.atan(36 / 2 / fl)
dist = (size * .62) / math.tan(fov / 2) * (1.0 if VIEW != 'close' else .45) * float(os.environ.get('DISTMUL', 1))
cam.location = tgt + dirv * dist
cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (tgt - cam.location).length; cam.data.dof.aperture_fstop = {'close': 6.3, 'low': 9}.get(VIEW, 14)

# ---------- 렌더 ----------
sc.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try:
            prefs.compute_device_type = t; prefs.get_devices()
            if any(d.type == t for d in prefs.devices):
                for d in prefs.devices: d.use = True
                sc.cycles.device = 'GPU'; print('GPU', t); break
        except Exception: pass
except Exception as e: print('gpu?', e)
sc.cycles.samples = SAMP; sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = RW, RH
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - High Contrast'; sc.view_settings.exposure = -0.35
except Exception: pass
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('DONE', out)
