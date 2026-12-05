"""Tailor the volume candidate without changing bones, weights or contact tips."""
from pathlib import Path
import bpy
import math
import json

ROOT = Path(__file__).resolve().parents[2] / 'docs/assets/astronaut-hands'
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'astronaut-hands-volume-review.blend'))
report = []
for side in ['Left', 'Right']:
    rig = bpy.data.objects['HAND_RIG.' + side[0]]
    bones = [b for b in rig.data.bones if '.' in b.name]
    for obj in bpy.data.collections['HAND / ' + side].objects:
        if obj.type != 'MESH':
            continue
        changed = 0
        for vertex in obj.data.vertices:
            p = vertex.co.copy()
            q = p.copy()
            if obj.name.startswith(('HAND_SURFACE', 'HAND_STITCHING', 'Grip pad')) and p.z > .035:
                candidates = []
                for bone in bones:
                    axis = bone.tail_local - bone.head_local
                    t = max(0, min(1, (p - bone.head_local).dot(axis) / axis.length_squared))
                    center = bone.head_local + axis * t
                    candidates.append(((p - center).length, bone, t, center))
                distance, bone, t, center = min(candidates, key=lambda item: item[0])
                # Distal pads are calibrated contact surfaces for all three gestures.
                if not bone.name.endswith('.3') and distance < .023:
                    dorsal = max(0, min(1, -(p.y - center.y) / .008))
                    crease = math.exp(-((t - .82) / .10) ** 2)
                    reduction = .055 * crease * dorsal
                    if bone.name.startswith('thumb'):
                        reduction += .09 * math.sin(math.pi * t) ** 2
                    q = center + (p - center) * (1 - reduction)
            elif obj.name.startswith(('HAND_SLEEVE', 'HAND_STITCHING')) and -.055 < p.z < -.012:
                # Shallow folds, not inflated rings, at the glove/sleeve transition.
                fade = math.sin(math.pi * (p.z + .055) / .043) ** 2
                scale = 1 - .10 * fade
                q.x *= scale
                q.y *= scale
            if (q - p).length > 1e-9:
                vertex.co = q
                changed += 1
        obj.data.update()
        report.append({'object': obj.name, 'changedVertices': changed})

# Lift charcoal out of near-black so existing seams and fabric read in the cabin.
for name, factor in [('Graphite woven glove', 2.6), ('Reinforced finger pads', 1.65), ('Dark cuff rubber', 1.4)]:
    mat = bpy.data.materials['HAND / ' + name]
    for node in mat.node_tree.nodes:
        if node.type == 'VALTORGB':
            for stop in node.color_ramp.elements:
                stop.color = tuple(min(.22, c * factor) for c in stop.color[:3]) + (1,)
        elif node.type == 'BSDF_PRINCIPLED':
            node.inputs['Specular IOR Level'].default_value = .24
            node.inputs['Sheen Weight'].default_value = .18
    mat.diffuse_color = tuple(min(.22, c * factor) for c in mat.diffuse_color[:3]) + (1,)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'astronaut-hands-tailored.blend'))
(ROOT / 'surface-polish/tailoring-validation.json').write_text(json.dumps(report, indent=2) + '\n')
print('TAILORED_HANDS_SAVED')
