"""Give existing glove reinforcements softer textile profiles and readable seams."""
from pathlib import Path
import bpy
import math
import json

ROOT = Path(__file__).resolve().parents[2] / 'docs/assets/astronaut-hands'
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'astronaut-hands-silhouette.blend'))
report = []
for side in ['Left', 'Right']:
    for obj in bpy.data.collections['HAND / ' + side].objects:
        if obj.type != 'MESH' or not obj.name.startswith(('Dorsal metacarpal pad', 'Grip pad')):
            continue
        lo = [min(v.co[i] for v in obj.data.vertices) for i in range(3)]
        hi = [max(v.co[i] for v in obj.data.vertices) for i in range(3)]
        cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
        width, height = max(hi[0] - lo[0], .001), max(hi[2] - lo[2], .001)
        for vertex in obj.data.vertices:
            p = vertex.co
            x, z = (p.x - cx) / width * 2, (p.z - cz) / height * 2
            # Taper panel ends instead of keeping a rectangular slab silhouette.
            p.x = cx + (p.x - cx) * (1 - .10 * abs(z) ** 3)
        for modifier in obj.modifiers:
            if modifier.type == 'BEVEL':
                modifier.segments = max(modifier.segments, 4)
        report.append(obj.name)

# Use a lighter thread and subtly different weave in the soft reinforcement.
thread = bpy.data.materials['HAND / Seam thread']
for node in thread.node_tree.nodes:
    if node.type == 'VALTORGB':
        for stop in node.color_ramp.elements:
            stop.color = tuple(min(.42, c * 1.30) for c in stop.color[:3]) + (1,)
reinforcement = bpy.data.materials['HAND / Reinforced finger pads']
for node in reinforcement.node_tree.nodes:
    if node.type == 'TEX_WAVE':
        node.inputs['Scale'].default_value = 250
    elif node.type == 'BUMP':
        node.inputs['Distance'].default_value = .00016
        node.inputs['Strength'].default_value = .30
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'astronaut-hands-reinforced.blend'))
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'hand-gestures-silhouette.blend'))
library = next(lib for lib in bpy.data.libraries if 'astronaut-hands' in lib.filepath)
library.filepath = '//astronaut-hands-reinforced.blend'
library.reload()
bpy.context.window_manager.windows[0].scene = bpy.data.scenes['02 Credential present']
bpy.data.scenes['02 Credential present'].frame_set(65)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'hand-gestures-reinforced.blend'))
(ROOT / 'surface-polish/reinforcements.json').write_text(json.dumps({
    'shapedPanels': report, 'handSurfaceUnchanged': True,
    'bonesWeightsAndActionsUnchanged': True,
}, indent=2) + '\n')
