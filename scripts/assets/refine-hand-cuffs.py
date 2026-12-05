"""Finish cuffs and sleeve fabric without changing finger contacts or animation."""
from pathlib import Path
import bpy
import json

ROOT = Path(__file__).resolve().parents[2] / 'docs/assets/astronaut-hands'
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'astronaut-hands-reinforced.blend'))
report = []
for suffix in ['L', 'R']:
    sleeve = bpy.data.objects['HAND_SLEEVE.' + suffix]
    cuff_slot = next(i for i, m in enumerate(sleeve.data.materials) if m.name == 'HAND / Dark cuff rubber')
    cuff_vertices = {v for f in sleeve.data.polygons if f.material_index == cuff_slot for v in f.vertices}
    for index in cuff_vertices:
        p = sleeve.data.vertices[index].co
        p.x *= .94
        p.y *= .94
    sleeve.data.update()
    report.append({'object': sleeve.name, 'cuffVertices': len(cuff_vertices), 'radialScale': .94})

fabric = bpy.data.materials['HAND / Ivory pressure fabric']
for node in fabric.node_tree.nodes:
    if node.type == 'BUMP':
        node.inputs['Distance'].default_value = .00009
        node.inputs['Strength'].default_value = .18
    elif node.type == 'VALTORGB':
        # Smaller variation keeps the weave readable without a mottled appearance.
        stops = node.color_ramp.elements
        average = [(stops[0].color[i] + stops[-1].color[i]) / 2 for i in range(3)]
        for stop in stops:
            stop.color = tuple(average[i] + (stop.color[i] - average[i]) * .55 for i in range(3)) + (1,)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'astronaut-hands-cuff-finish.blend'))
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'hand-gestures-reinforced.blend'))
library = next(lib for lib in bpy.data.libraries if 'astronaut-hands' in lib.filepath)
library.filepath = '//astronaut-hands-cuff-finish.blend'
library.reload()
bpy.context.window_manager.windows[0].scene = bpy.data.scenes['01 Tablet raise']
bpy.data.scenes['01 Tablet raise'].frame_set(81)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'hand-gestures-cuff-finish.blend'))
(ROOT / 'surface-polish/cuff-finish.json').write_text(json.dumps(report, indent=2) + '\n')
