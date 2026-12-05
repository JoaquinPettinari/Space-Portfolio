"""Create the disconnected review state with independently deformable patch leads."""
from pathlib import Path
import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[2] / 'docs/assets/relay-panel'
assert Path(bpy.data.filepath).name == 'cruz-del-sur-relay-port-placement.blend'
if bpy.data.is_dirty:
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'relay-placement-live-safety.blend'), copy=True)
scene = bpy.context.scene
module = bpy.data.objects['RELAY / Installed port module']
collection = bpy.data.collections['RELAY / 03 Patch cables']
moving_parts = ('removable plug 1', 'strain relief', 'bayonet ring', 'seal ring', 'grip flute', 'lock witness')
for channel, z in [('POWER', 1.80), ('SIGNAL', 1.57), ('SYNC', 1.34)]:
    control = bpy.data.objects.new('RELAY / ' + channel + ' drag control', None)
    collection.objects.link(control)
    control.parent = module
    control.empty_display_size = .045
    origin = Vector((.291, -.061, z))
    control.location = origin
    control['channel'] = channel.lower()
    control['connected_position'] = list(origin)
    control['runtime_role'] = 'draggable_free_plug'
    parts = [o for o in scene.objects if o.name.startswith('RELAY / ' + channel + ' ')
             and o.parent == module and o.location.x > .2
             and any(part in o.name for part in moving_parts)]
    assert len(parts) == 16, (channel, len(parts))
    for obj in parts:
        local = obj.location.copy()
        obj.parent = control
        obj.location = local - origin
    lead = bpy.data.objects['RELAY / ' + channel + ' patch lead']
    points = lead.data.splines[0].bezier_points
    for index, point in enumerate(points):
        point.handle_left_type = 'VECTOR'
        point.handle_right_type = 'VECTOR'
        t = index / (len(points) - 1)
        for axis, anchor in enumerate((-.245, -.061, z)):
            driver = point.driver_add('co', axis).driver
            variable = driver.variables.new()
            variable.name = 'end'
            variable.type = 'SINGLE_PROP'
            variable.targets[0].id = control
            variable.targets[0].data_path = f'location[{axis}]'
            offset = -.046 if axis == 0 else 0
            sag = -.007 * 4 * t * (1 - t) if axis == 2 else 0
            driver.expression = f'{anchor}+(end+({offset})-({anchor}))*{t}+({sag})'
    control.location = (.12, -.10, z - .065)
    bpy.context.view_layer.update()
    evaluated = lead.evaluated_get(bpy.context.evaluated_depsgraph_get())
    endpoint = evaluated.data.splines[0].bezier_points[-1].co
    assert (endpoint - (control.location + Vector((-.046, 0, 0)))).length < .00001

bpy.data.objects['RELAY / Circuit count'].data.body = '0 / 3 CIRCUITS CONNECTED'
for name in ['Circuit count', 'Restore button outline', 'Restore label']:
    obj = bpy.data.objects['RELAY / ' + name]
    muted = obj.data.materials[0].copy()
    muted.name = 'RELAY / Inactive ' + name
    shader = next(n for n in muted.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Base Color'].default_value = (.20, .29, .31, 1)
    shader.inputs['Emission Color'].default_value = (.12, .23, .25, 1)
    shader.inputs['Emission Strength'].default_value = .25
    obj.data.materials[0] = muted
scene['relay_initial_state'] = 'offline / 0 of 3; drag controls deform cables; app interaction pending'
scene.render.filepath = str(OUT / 'relay-disconnected.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'cruz-del-sur-relay-port-disconnected.blend'))
bpy.ops.render.render(write_still=True)
print('Saved disconnected panel: 3 free plugs, 3 deformable cables, 0/3; runtime integration pending.')
