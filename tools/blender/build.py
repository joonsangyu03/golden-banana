"""마루·미호 블렌더 작업 파일을 만든다. python3 tools/blender/build.py <glb 폴더> <마루.png> <미호.png> <결과.blend>
GLB 밑그림을 들여와 면을 잇고, 색마다 진짜 재질(피부, 머리카락, 천, 깃털, 나무, 대나무)을 나눠 주고, 윤곽선·조명·카메라를 놓는다"""
import bpy, bmesh, sys, math, os
from mathutils import Vector
SRC, REF_M, REF_H, OUT = sys.argv[1:5]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
lin = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
hx = lambda h: tuple(lin(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))
# 이름, 기준색들, 거칠기, 성질
KINDS = [
    ('피부', ['#ffd9c4'], .48, dict(sss=.10)), ('검은 머리', ['#2b2830', '#423f49'], .5, dict(aniso=.7, strand=1)), ('흰 머리', ['#fbf0de', '#d8c6b6', '#fbf7f3', '#cfc5d2', '#ece4ea'], .55, dict(aniso=.6, sss=.04, strand=1)),
    ('시바 탈', ['#f2a932', '#fdebd2'], .32, dict(coat=.5)), ('여우 탈', ['#fbf4e9', '#fdf8f0'], .28, dict(coat=.6)), ('붉은 끈', ['#bd3428', '#97261e', '#c93a2c', '#9c2620'], .62, dict(sheen=.5, weave=1)), ('검은 천과 깃털', ['#26242b', '#45434d', '#2c2a31'], .46, dict(sheen=.35, aniso=.4)),
    ('삼베', ['#f3dfae', '#c49a68', '#f7efdd', '#ece0cb', '#f2ddb0', '#c3b6b2'], .88, dict(sheen=.4, weave=1)), ('나무', ['#80553a', '#6a452f', '#a57850', '#7a5b3c', '#9a6b4c'], .6, dict(grain=1)), ('대나무와 금술', ['#d9a838', '#b98422', '#c99a4c'], .34, dict(coat=.4)), ('새끼줄', ['#b08a5c', '#c4a06a', '#d6b780'], .85, dict(weave=1)),
    ('물고기', ['#5b4a4e', '#5a5560', '#dcc49c', '#8a7468', '#7c746f', '#3b3034'], .3, dict(coat=.7)), ('먹', ['#1b1213', '#140d0d', '#5a2a22'], .25, dict(coat=.5)), ('흰 점', ['#ffffff'], .2, dict(coat=.5)), ('볼 연지', ['#f6b79c'], .5, {}), ('부적 글씨', ['#a8432f'], .7, {}),
]
def paint(name, rough, o):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; a = N.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; a.location = (-900, 200)
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 14; n.location = (-900, -100); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = .22; mx.location = (-500, 200); L.new(a.outputs['Color'], mx.inputs['A']); L.new(n.outputs['Color' if 'Color' in n.outputs else 0], mx.inputs['B']); L.new(mx.outputs['Result'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = o.get('coat', 0); b.inputs['Coat Roughness'].default_value = .18; b.inputs['Sheen Weight'].default_value = o.get('sheen', 0); b.inputs['Anisotropic'].default_value = o.get('aniso', 0)
    if o.get('sss'): b.inputs['Subsurface Weight'].default_value = o['sss'] * 3; b.inputs['Subsurface Radius'].default_value = (1, .35, .2); b.inputs['Subsurface Scale'].default_value = .02
    if o.get('weave') or o.get('grain') or o.get('strand'):
        c = N.new('ShaderNodeTexCoord'); c.location = (-1300, -400); w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 120 if o.get('weave') else 34 if o.get('strand') else 18; w.inputs['Distortion'].default_value = 2 if o.get('weave') else 3 if o.get('strand') else 7; w.inputs['Detail'].default_value = 3; w.location = (-900, -400); L.new(c.outputs['Object'], w.inputs['Vector']); u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .22; u.inputs['Distance'].default_value = .002; u.location = (-500, -400); L.new(w.outputs['Fac' if 'Fac' in w.outputs else 0], u.inputs['Height']); L.new(u.outputs['Normal'], b.inputs['Normal'])
    m.diffuse_color = (*hx(KIND_COL[name]), 1); return m
KIND_COL = {k[0]: k[1][0] for k in KINDS}; MAT = {k[0]: paint(k[0], k[2], k[3]) for k in KINDS}; PAL = [(hx(c), k[0]) for k in KINDS for c in k[1]]
ink = bpy.data.materials.new('윤곽선'); ink.use_nodes = True; N, L = ink.node_tree.nodes, ink.node_tree.links; N.clear(); o_ = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (.012, .006, .005, 1); t = N.new('ShaderNodeBsdfTransparent'); g = N.new('ShaderNodeNewGeometry'); lp = N.new('ShaderNodeLightPath'); mx = N.new('ShaderNodeMixShader'); mt = N.new('ShaderNodeMath'); mt.operation = 'MAXIMUM'; inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; L.new(lp.outputs['Is Camera Ray'], inv.inputs[1]); L.new(g.outputs['Backfacing'], mt.inputs[0]); L.new(inv.outputs[0], mt.inputs[1]); L.new(mt.outputs[0], mx.inputs[0]); L.new(e.outputs[0], mx.inputs[1]); L.new(t.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o_.inputs[0]); ink.use_backface_culling = True
def orb_mat():
    m = bpy.data.materials.new('무지개 구슬'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; c = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7; n.inputs['Distortion'].default_value = 1.6; n.inputs['Detail'].default_value = 1; L.new(c.outputs['Object'], n.inputs['Vector']); r = N.new('ShaderNodeValToRGB'); L.new(n.outputs[0], r.inputs[0]); E = r.color_ramp.elements; E[0].position = .28; E[0].color = (*hx('#141f6e'), 1); E[1].position = .74; E[1].color = (*hx('#ffd84f'), 1)
    for p, h in ((.42, '#1ba6a8'), (.52, '#2c4fc4'), (.6, '#ef4f9c'), (.67, '#ff9a5c')): q = E.new(p); q.color = (*hx(h), 1)
    L.new(r.outputs[0], b.inputs['Base Color']); L.new(r.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .55; b.inputs['Roughness'].default_value = .06; b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .02; return m
def tex_mat(o, name, rough, sss=0, weave=False):
    m = o.data.materials[0]
    if m.name == name: return
    m.name = name; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Emission Strength'].default_value = 0
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (1, .35, .2); b.inputs['Subsurface Scale'].default_value = .02
    if weave: b.inputs['Sheen Weight'].default_value = .4; N, L = m.node_tree.nodes, m.node_tree.links; c = N.new('ShaderNodeTexCoord'); w = N.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 110; w.inputs['Distortion'].default_value = 2.5; L.new(c.outputs['Object'], w.inputs['Vector']); u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .25; u.inputs['Distance'].default_value = .002; L.new(w.outputs[1], u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal'])
KO = dict(tilt='몸 전체', body='골반', chest='가슴', head='머리', armR='오른팔', armL='왼팔', legR='오른다리', legL='왼다리', skirt='치마', tail='꽁지머리', capeB='깃털 망토', hook='낚싯줄')
def load(who, ko, x):
    col = bpy.data.collections.new(ko); S.collection.children.link(col); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{who}.glb'); new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for c in list(o.users_collection): c.objects.unlink(o)
        col.objects.link(o)
        if o.type != 'MESH':
            o.empty_display_type = 'SPHERE'; o.empty_display_size = .035; k = o.name.split('_', 1)[-1].split('.')[0]; o.name = f'{ko} {KO.get(k, k.replace("dangle", "장식 "))}'.strip() if o.name != who else ko; continue
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.00012); bm.normal_update(); bm.to_mesh(o.data); bm.free(); me = o.data; tex = '_cloth' in o.name; face = o.name.startswith(f'{who}_face'); orb = o.name.startswith(f'{who}_orb')
        if orb: me.materials.clear(); me.materials.append(orb_mat()); o.name = f'{ko} 구슬'
        elif face: tex_mat(o, f'{ko} 얼굴', .46, .28); o.name = f'{ko} 얼굴'
        elif tex: tex_mat(o, f'{ko} 기운 옷', .9, 0, True); o.name = f'{ko} 옷'
        else:
            ca = me.color_attributes[0]; ca.name = 'Color'; me.materials.clear(); idx = {}; vals = [tuple(d.color[:3]) for d in ca.data]; cache = {}
            for p in me.polygons:
                q = [vals[(i if ca.domain == 'CORNER' else me.loops[i].vertex_index)] for i in p.loop_indices]; a = tuple(round(sum(v[j] for v in q) / len(q), 3) for j in range(3))
                if a not in cache: cache[a] = min(PAL, key=lambda P: sum((math.sqrt(max(0, P[0][j])) - math.sqrt(max(0, a[j]))) ** 2 for j in range(3)))[1]
                k = cache[a]
                if k not in idx: idx[k] = len(me.materials); me.materials.append(MAT[k])
                p.material_index = idx[k]
            o.name = f'{ko} 모형'
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_auto_smooth(angle=math.radians(48)); o.select_set(False)
        n = len(me.materials); me.materials.append(ink); sd = o.modifiers.new('윤곽선', 'SOLIDIFY'); sd.thickness = -.0062; sd.offset = -1; sd.use_flip_normals = True; sd.use_rim = False; sd.material_offset = n; sd.thickness = .0062; sd.offset = 1
    root = next(o for o in new if o.parent is None); root.location.x = x; return root
maru, miho = load('maru', '마루', -.62), load('miho', '미호', .62)
# 밑그림
rc = bpy.data.collections.new('밑그림 (렌더 제외)'); S.collection.children.link(rc); rc.hide_render = True
for f, x, n in ((REF_M, -2.2, '마루 원화'), (REF_H, 2.2, '미호 원화')): im = bpy.data.images.load(f); im.name = n; im.pack(); e = bpy.data.objects.new(n, None); e.empty_display_type = 'IMAGE'; e.data = im; e.empty_display_size = 1.95; e.location = (x, 0, .93); e.rotation_euler = (math.pi / 2, 0, 0); rc.objects.link(e)
# 무대와 조명
st = bpy.data.collections.new('무대와 조명'); S.collection.children.link(st); prof = [(-4.5, 0), (1.6, 0)] + [(1.6 + 1.6 * math.sin(a / 14 * math.pi / 2), 1.6 - 1.6 * math.cos(a / 14 * math.pi / 2)) for a in range(1, 15)] + [(3.2, 7)]
me = bpy.data.meshes.new('배경지'); me.from_pydata([(x, y, z) for x in (-9, 9) for y, z in prof], [], [(i, i + 1, len(prof) + i + 1, len(prof) + i) for i in range(len(prof) - 1)]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); bg = bpy.data.objects.new('배경지', me); st.objects.link(bg); m = bpy.data.materials.new('배경지'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*hx('#3d5358'), 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .95; me.materials.append(m)
def area(n, loc, at, size, watt, col): d = bpy.data.lights.new(n, 'AREA'); d.energy = watt; d.size = size; d.color = hx(col); o = bpy.data.objects.new(n, d); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); st.objects.link(o); return o
area('주광 (노을)', (-2.6, -3.4, 3.2), (0, 0, .9), 1.5, 210, '#ffd3a6'); area('보조광 (하늘)', (3.4, -2.8, 1.8), (0, 0, .9), 2.6, 60, '#a9c8ff'); area('테두리 (주황)', (-2.6, 1.9, 2.6), (0, 0, 1.0), 1.0, 230, '#ff9a55'); area('테두리 (파랑)', (2.8, 1.9, 2.3), (0, 0, 1.0), 1.0, 190, '#7fb0ff'); area('배경 빛', (0, 1.2, 1.5), (0, 3.2, 1.7), 1.4, 45, '#ffb070')
w = bpy.data.worlds.new('방'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*hx('#5b6b80'), 1); w.node_tree.nodes['Background'].inputs[1].default_value = .32
def cam(n, loc, at, lens): d = bpy.data.cameras.new(n); d.lens = lens; o = bpy.data.objects.new(n, d); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); st.objects.link(o); return o
cam('카메라 둘', (0, -8.4, 1.3), (0, 0, .9), 82); cam('카메라 마루', (-.62, -8.2, 1.2), (-.62, 0, .9), 138); cam('카메라 미호', (.62, -8.2, 1.2), (.62, 0, .9), 138); cam('카메라 마루 얼굴', (-1.35, -3.0, 1.5), (-.68, 0, 1.28), 105); cam('카메라 미호 얼굴', (1.3, -3.0, 1.45), (.6, 0, 1.24), 105); S.camera = bpy.data.objects['카메라 둘']
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 96; S.cycles.use_denoising = True; S.cycles.max_bounces = 6; S.render.resolution_x, S.render.resolution_y = 1920, 1080; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.render.film_transparent = False
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True); print('저장', OUT, os.path.getsize(OUT) // 1024, 'KB', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), '면')
