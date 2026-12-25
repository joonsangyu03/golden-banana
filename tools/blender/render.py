"""python3 render.py <blend> <결과.png> <카메라> [가로 세로 샘플] [마루각도 미호각도] [숨길 모음]"""
import bpy, sys, math
a = sys.argv[1:]; bpy.ops.wm.open_mainfile(filepath=a[0]); S = bpy.context.scene; S.camera = bpy.data.objects[a[2]]; S.render.resolution_x, S.render.resolution_y, S.cycles.samples = (int(v) for v in a[3:6]) if len(a) > 5 else (960, 540, 24)
for n, v in zip(('마루', '미호'), a[6:8]): o = bpy.data.objects[n]; o.rotation_mode = 'XYZ'; o.rotation_euler.z += math.radians(float(v))
for n in a[8:]: bpy.data.collections[n].hide_render = True
S.render.filepath = a[1]; bpy.ops.render.render(write_still=True)
