"""python make.py OUT_DIR [--keep-textures]: builds, animates and exports the character as character.glb."""
import json, os, sys
import bpy
import build, animate
bpy.context.preferences.filepaths.save_version = 0
out = sys.argv[1]
rig = build.make(out); bpy.context.scene.render.fps = animate.FPS; animate.build_all(rig)
rig.animation_data_create()
for a in bpy.data.actions:  # one track for each movement, which is what the exporter looks for
    t = rig.animation_data.nla_tracks.new(); t.name = a.name; st = t.strips.new(a.name, 0, a); st.action_slot = a.slots[0]; t.mute = True
bpy.ops.wm.save_as_mainfile(filepath=out + '/character.blend')
if '--face' in sys.argv: json.dump({'fps': animate.FPS, 'face': {k: {n: [round(f[n], 3) for f in v] for n in ('blink', 'jaw', 'smile', 'brow')} for k, v in animate.FACE.items()}}, open(out + '/face.json', 'w'))
if '--no-export' not in sys.argv:
    for o in bpy.data.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out + '/raw.glb', export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=False, export_yup=True, export_skins=True, export_morph=True, export_morph_normal=False, export_apply=False, export_def_bones=False, export_optimize_animation_size=False, export_vertex_color='ACTIVE', export_image_format='AUTO', export_tangents=False)
    print('raw', os.path.getsize(out + '/raw.glb') // 1024, 'KB')
