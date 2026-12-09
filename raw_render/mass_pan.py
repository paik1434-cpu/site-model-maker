# PAN '원하는 매스 넣기' 예시 썸네일: 건물 유형별 폼보드 매스를 모델링해서 렌더
# blender -b --python mass_pan.py -- <출력폴더> [종류...]
import bpy, sys, math, os
from mathutils import Vector
argv = sys.argv[sys.argv.index('--')+1:]; OUT = argv[0]; ONLY = argv[1:]
RW, RH, SAMP = 480, 360, 64

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global M_W, M_G, M_D, M_R
    def mat(name, col, rough=.7, metal=0):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
    M_W = mat('foam', (.86,.85,.82,1)); M_G = mat('glass', (.20,.23,.27,1), .25); M_D = mat('dark', (.10,.10,.11,1)); M_R = mat('roof', (.74,.73,.70,1))
def box(x, y, z, w, d, h, m=None, name='b'):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h/2)); o = bpy.context.active_object; o.scale = (w, d, h); o.name = name
    o.data.materials.append(m or M_W); return o
def prism(x, y, z, w, d, h, rh, m=None):  # 박공지붕: 단면 삼각형을 x축 방향으로 압출
    me = bpy.data.meshes.new('gable'); hw, hd = w/2, d/2
    v = [(-hw,-hd,0),(hw,-hd,0),(hw,hd,0),(-hw,hd,0),(-hw,-hd,h),(hw,-hd,h),(hw,hd,h),(-hw,hd,h),(-hw,0,h+rh),(hw,0,h+rh)]
    f = [(0,3,2,1),(0,1,5,4),(2,3,7,6),(0,4,8,7,3),(1,2,6,9,5),(4,5,9,8),(7,8,9,6)]
    me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('gable', me); bpy.context.scene.collection.objects.link(o)
    o.location = (x, y, z); o.data.materials.append(m or M_W); return o
def cyl(x, y, z, r, h, m=None, seg=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=(x, y, z + h/2)); o = bpy.context.active_object; o.data.materials.append(m or M_W); return o
def windows(x, y, z0, w, d, floors, fh, cols, frac=.55, sides=('-y','+y'), band=False):
    """층마다 창(어두운 얇은 판)을 앞뒤 벽에 붙임. 폼보드 매스에 창 홈을 판 느낌."""
    for fl in range(floors):
        zc = z0 + fl*fh + fh*.52
        for s in sides:
            sg = -1 if s == '-y' else 1
            if band: box(x, y + sg*(d/2 + .06), zc - fh*.22, w*.94, .14, fh*.44, M_G)
            else:
                cw = w/cols
                for c in range(cols): box(x - w/2 + cw*(c+.5), y + sg*(d/2 + .06), zc - fh*.2, cw*frac, .14, fh*.42, M_G)
def build(kind):
    if kind == 'apt':   # 판상형 아파트 52x15, 15층, 계단실 코어 + 발코니 라인
        W, D, FH, N = 52, 15, 2.9, 15; box(0,0,0,W,D,FH*N)
        windows(0,0,0,W,D,N,FH,16,.5); box(0,0,FH*N,W+.6,D+.6,.5,M_R)
        for i in (-1,1): box(i*W*.27, 0, FH*N+.5, 5, 5, 3, M_R)
        for fl in range(N):
            for c in range(8): box(-W/2+W/8*(c+.5), -D/2-.9, fl*FH+.15, W/8*.62, 1.8, .22)  # 발코니 슬래브
        return ('아파트', W, D, FH*N)
    if kind == 'tower': # 오피스 타워 32x32, 20층, 세트백 + 핀
        W, FH = 32, 4
        box(0,0,0,W,W,FH*3); box(0,0,FH*3,W*.86,W*.86,FH*13); box(0,0,FH*16,W*.62,W*.62,FH*4)
        for (w,z0,n) in ((W,0,3),(W*.86,FH*3,13),(W*.62,FH*16,4)):
            for s in range(4):
                a = s*math.pi/2; 
                for fl in range(n):
                    L = w*.9; 
                    o = box(0,0,z0+fl*FH+FH*.2, L, .14, FH*.62, M_G); o.location = (math.sin(a)*(w/2+.06), -math.cos(a)*(w/2+.06), z0+fl*FH+FH*.2+FH*.31); o.rotation_euler = (0,0,a)
        box(0,0,FH*20,W*.5,W*.5,2.5,M_R); cyl(0,0,FH*20+2.5,.35,9)
        return ('오피스 타워', W, W, FH*20+11)
    if kind == 'shop':  # 상가 22x18, 4층, 1층 유리 + 간판 띠
        W, D, FH = 22, 18, 3.8; box(0,0,0,W,D,FH*4); box(0,-D/2-.05,.1,W*.94,.2,FH*.78,M_G)
        windows(0,0,FH,W,D,3,FH,5,.62); box(0,0,FH*4,W+.4,D+.4,.5,M_R); box(0,-D/2-.9,FH*.9,W*.96,1.8,.28,M_W)
        box(W*.3,D*.25,FH*4+.5,5,4,2.4,M_R); return ('상가', W, D, FH*4)
    if kind == 'villa': # 빌라 15x12, 4층, 위층으로 갈수록 뒤로 물러난 테라스
        W, D, FH = 15, 12, 3
        for i in range(4):
            dd = D - i*1.6; box(0, (D-dd)/2, i*FH, W, dd, FH)
            windows(0, (D-dd)/2, i*FH, W, dd, 1, FH, 3, .55, ('-y',))
            if i: box(0, -D/2 + (i*1.6)*0 + (D-dd) - .05, i*FH, W, .3, .9, M_R)
        box(0,(D-(D-4.8))/2,FH*4,W+.4,D-4.8+.4,.4,M_R); return ('빌라', W, D, FH*4)
    if kind == 'house': # 단독주택 11x9, 2층 + 박공지붕
        W, D, FH = 11, 9, 3.2; box(0,0,0,W,D,FH*2); prism(0,0,FH*2,W+.8,D+.8,.3,3.4,M_R)
        windows(0,0,0,W,D,2,FH,3,.42); box(-W*.15,-D/2-.08,.1,1.5,.16,2.3,M_D); box(W*.3,0,FH*2,1.2,1.2,4.6,M_R)
        return ('단독주택', W, D, FH*2+3.7)
    if kind == 'school':# 학교 L자 70x18 + 18x40, 4층, 중앙 현관
        FH = 3.8; box(0,0,0,70,18,FH*4); box(-26,-29,0,18,40,FH*4)
        windows(0,0,0,70,18,4,FH,18,.5); windows(-26,-29,0,18,40,4,FH,4,.5,('-y',)); 
        box(0,-9.7,0,12,3,FH*2.2,M_R); box(0,0,FH*4,70.6,18.6,.5,M_R); box(-26,-29,FH*4,18.6,40.6,.5,M_R)
        cyl(30,-14,0,2.5,5,M_D) if False else None; return ('학교', 70, 58, FH*4)
    if kind == 'factory':# 공장 55x32, 톱니지붕 + 굴뚝 + 상차장
        W, D, H = 55, 32, 8; box(0,0,0,W,D,H)
        for i in range(5):
            x = -W/2 + W/5*(i+.5); o = prism(x, 0, H, W/5, D, .1, 4.2, M_R); 
        box(0,-D/2-.05,2,W*.8,.2,3.2,M_G); 
        for i in range(4): box(-W*.33+i*W*.22,-D/2-.1,.1,6,.25,5,M_D)
        cyl(W/2-6,D/2-6,0,1.5,22,M_W); box(W/2+4,0,0,8,D*.5,4); return ('공장', W+8, D, 22)
    if kind == 'pavilion':# 파빌리온 12x8: 기둥 + 얇은 지붕판 + 유리 박스
        W, D = 12, 8; box(0,0,0,W,D,.35,M_R)
        for sx in (-1,1):
            for sy in (-1,1): box(sx*(W/2-.5), sy*(D/2-.5), .35, .5, .5, 3.6)
        box(0,0,3.95,W+3,D+3,.45); box(1.5,0,.35,W*.45,D*.7,3.6,M_G); box(-W*.25,-D/2+.2,.35,.3,.3,3.6,M_R)
        return ('파빌리온', W+3, D+3, 4.4)
KINDS = ['apt','tower','shop','villa','house','school','factory','pavilion']

def render(kind):
    reset(); name, w, d, h = build(kind); sc = bpy.context.scene
    for o in sc.objects:
        if o.type == 'MESH':
            for p in o.data.polygons: p.use_smooth = False
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in sc.objects if o.type=='MESH' for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    ctr = (lo+hi)/2; r = max(hi.x-lo.x, hi.y-lo.y, hi.z-lo.z)
    bpy.ops.mesh.primitive_plane_add(size=r*10, location=(ctr.x, ctr.y, 0)); gp = bpy.context.active_object; gp.is_shadow_catcher = True
    def area(nm, loc, e, sz, col):
        l = bpy.data.lights.new(nm,'AREA'); l.energy = e; l.size = sz; l.color = col; ob = bpy.data.objects.new(nm,l); sc.collection.objects.link(ob); ob.location = loc
        ob.rotation_euler = (ctr-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area('K',(ctr.x-r*1.0,ctr.y-r*1.1,ctr.z+r*1.5),95*r*r,r*1.3,(1,.94,.86)); area('F',(ctr.x+r*1.4,ctr.y-r*.5,ctr.z+r*.4),26*r*r,r*1.6,(.8,.8,1))
    area('R',(ctr.x+r*.2,ctr.y+r*1.4,ctr.z+r*1.0),60*r*r,r,(.85,.82,1))
    sc.world = bpy.data.worlds.new('W'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (.05,.05,.06,1); bg.inputs[1].default_value = .8
    cam = bpy.data.objects.new('C', bpy.data.cameras.new('C')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 60; fov = 2*math.atan(18/60)
    dirv = Vector((-.62,-.85,.62)).normalized(); tgt = ctr.copy()
    cam.location = tgt + dirv*(r*1.0/math.tan(fov/2)*1.12)
    cam.rotation_euler = (tgt-cam.location).to_track_quat('-Z','Y').to_euler()
    sc.render.engine = 'CYCLES'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        for t in ('OPTIX','CUDA'):
            try:
                pr.compute_device_type = t; pr.get_devices()
                if any(x.type==t for x in pr.devices):
                    for x in pr.devices: x.use = True
                    sc.cycles.device = 'GPU'; break
            except Exception: pass
    except Exception: pass
    sc.cycles.samples = SAMP; sc.cycles.use_denoising = True; sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = RW, RH; sc.render.image_settings.color_mode = 'RGBA'
    try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - High Contrast'; sc.view_settings.exposure = -.2
    except Exception: pass
    sc.render.filepath = os.path.join(OUT, 'm-%s.png' % kind); bpy.ops.render.render(write_still=True); print('DONE', kind, name, round(w), round(d), round(h))
for k in (ONLY or KINDS): render(k)
