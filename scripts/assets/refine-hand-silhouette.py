"""Refine glove silhouette and relax credential fingers; preserve contact pads."""
from pathlib import Path
import bpy
import math
import json

ROOT = Path(__file__).resolve().parents[2] / 'docs/assets/astronaut-hands'
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'astronaut-hands-tailored.blend'))
report = []
for side in ['Left', 'Right']:
    rig = bpy.data.objects['HAND_RIG.' + side[0]]
    thumb = rig.data.bones['thumb.3']
    axis = thumb.tail_local - thumb.head_local
    for obj in bpy.data.collections['HAND / ' + side].objects:
        if obj.type != 'MESH' or not obj.name.startswith(('HAND_SURFACE', 'HAND_STITCHING', 'Grip pad thumb')):
            continue
        count = 0
        for v in obj.data.vertices:
            p = v.co.copy()
            # Keep the calibrated fingertip neighbourhood exactly unchanged.
            if (p - thumb.tail_local).length < .007:
                continue
            t = (p - thumb.head_local).dot(axis) / axis.length_squared
            if not 0 < t < 1:
                continue
            center = thumb.head_local + axis * t
            radial = p - center
            if radial.length > .019:
                continue
            # Oval dorsal silhouette, tapering continuously into both joints.
            blend = math.sin(math.pi * t) ** 2
            dorsal = max(0, min(1, -radial.y / .006))
            v.co = center + radial * (1 - .18 * blend * dorsal)
            count += 1
        obj.data.update()
        report.append({'object': obj.name, 'changedVertices': count})
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'astronaut-hands-silhouette.blend'))

bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'hand-gestures-tailored.blend'))
library = next(lib for lib in bpy.data.libraries if 'astronaut-hands' in lib.filepath)
library.filepath = '//astronaut-hands-silhouette.blend'
library.reload()
scene = bpy.data.scenes['02 Credential present']
bpy.context.window_manager.windows[0].scene = scene
rig = next(obj for obj in scene.objects if obj.type == 'ARMATURE')
action = rig.animation_data.action.copy()
action.name = 'Credential relaxed free fingers'
rig.animation_data.action = action
if action.slots:
    rig.animation_data.action_slot = action.slots[0]
offsets = {'middle.1': .10, 'middle.2': .18, 'ring.1': .06, 'ring.2': .12, 'pinky.2': .08}
for layer in action.layers:
    for strip in layer.strips:
        bag = strip.channelbag(rig.animation_data.action_slot)
        if not bag:
            continue
        for curve in bag.fcurves:
            for name, offset in offsets.items():
                if curve.data_path == f'pose.bones["{name}"].rotation_euler' and curve.array_index == 0:
                    for key in curve.keyframe_points:
                        key.co.y += offset
                        key.handle_left.y += offset
                        key.handle_right.y += offset
scene.frame_set(65)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'hand-gestures-silhouette.blend'))
(ROOT / 'surface-polish/silhouette-validation.json').write_text(json.dumps({
    'objects': report, 'credentialFreeFingerOffsetsRadians': offsets,
    'contactTipExclusionRadiusM': .007,
}, indent=2) + '\n')

