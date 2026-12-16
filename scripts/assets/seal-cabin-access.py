"""Edit the loaded cabin in world metres. The exporter runs this before batching."""
from pathlib import Path

import bpy
from mathutils import Vector


scene = bpy.context.scene
assert 'SLOT / Sliding leaves' in scene.objects
assert 'Access / Inner lintel' not in scene.objects
access = bpy.data.collections['08 Sliding access door']
ceiling = bpy.data.collections['03 Ceiling']
graphite = bpy.data.materials['STUDIO / Warm graphite enamel']
rail = bpy.data.materials['STUDIO / Powder coated structural rails']
rubber = bpy.data.materials['STUDIO / Carbon rubber']
bronze = bpy.data.materials['STUDIO / Worn machined bronze steel']
lamp = bpy.data.materials['CABIN / REFERENCE / Warm diffuser']


def panel(name, centre, size, material, bevel=0, parent=None, collection=access):
    x, y, z = centre
    w, h, d = size
    # Keep the mesh local for the exporter's planar UV projection.
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(
        [(a*w/2, b*d/2, c*h/2) for c in (-1, 1) for b in (-1, 1) for a in (-1, 1)],
        [], [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (1, 3, 7, 5),
             (3, 2, 6, 7), (2, 0, 4, 6)])
    mesh.update()
    mesh.materials.append(material)
    obj = bpy.data.objects.new('Access / ' + name, mesh)
    collection.objects.link(obj)
    obj.location = (x, -z, y)
    if parent:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    if bevel:
        edge = obj.modifiers.new('Edge break', 'BEVEL')
        edge.width = bevel
        edge.segments = 1
        obj.modifiers.new('Panel normals', 'WEIGHTED_NORMAL')
    return obj


# The leaves span z=11.58..11.796 and reach x=±2.74 when retracted.
# Close both faces, ends, top and underside around the entire sliding track.
for side, pivot in [(-1, 'LEAF_LEFT_SLIDE'), (1, 'LEAF_RIGHT_SLIDE')]:
    x = side * 2.095
    panel('Passage cheek', (x, 1.35, 11.355), (1.51, 2.78, .41), rail)
    panel('Cabin cheek', (x, 1.35, 11.883), (1.51, 2.78, .15), rail)
    panel('Track end', (side * 2.81, 1.35, 11.68), (.12, 2.78, .44), rubber)
    # A continuous backing on each moving leaf closes its chamfers. The
    # overlapping lip is offset in depth so the leaves never share a face.
    leaf = scene.objects[pivot]
    panel('Leaf backing', (side * .685, 1.315, 11.596),
          (1.37, 2.71, .026), rail, parent=leaf)
    panel('Jamb reveal', (side * 1.36, 1.25, 12.082), (.055, 2.54, .28), graphite, .006)
    panel('Wear strip', (side * 1.345, 1.25, 12.23), (.042, 2.48, .024), bronze, .004)
    for y in (.32, 2.22):
        panel('Guide lamp', (side * 1.344, y, 12.245), (.016, .24, .009), lamp)

panel('Rebated meeting seal', (0, 1.315, 11.577), (.046, 2.71, .014),
      rubber, parent=scene.objects['LEAF_LEFT_SLIDE'])
panel('Track bed', (0, -.046, 11.55), (5.72, .08, .82), rubber)
panel('Track cover', (0, 2.945, 11.55), (5.72, .49, .82), rubber)
panel('Outer lintel', (0, 2.65, 11.353), (2.71, .30, .41), rail)
panel('Inner lintel', (0, 2.65, 11.99), (2.71, .30, .36), graphite)
panel('Indicator recess', (0, 2.572, 12.18), (2.36, .122, .048), rubber, .012)
panel('Lintel edging', (0, 2.51, 12.19), (2.39, .02, .045), bronze, .005)

# Retain the original animated access indicators, now on the cabin-facing lip.
for obj in access.objects:
    if obj.name.startswith('HEADER_INDICATOR') and not obj.hide_render:
        obj.matrix_world.translation += Vector((0, -.744, -.158))


def overhead(name, centre, size, material, bevel=0):
    return panel(name, centre, size, material, bevel, collection=ceiling)


# Match the existing four centre diffusers and leave the panoramic glass clear.
for side in (-1, 1):
    overhead('Spine shoulder', (side * .159, 3.083, 15.23), (.156, .105, 5.99), rail, .012)
    overhead('Spine inlay', (side * .223, 3.026, 15.23), (.016, .014, 5.94), bronze)
    overhead('Outboard rail', (side * 2.72, 3.086, 15.23), (.204, .099, 5.99), rail, .015)
    for z in (12.85, 14.08, 15.31, 16.54, 17.62):
        overhead('Vent well', (side * 2.72, 3.035, z), (.144, .013, .56), rubber)
        for slot in range(-3, 4):
            overhead('Vent blade', (side * 2.72, 3.021, z + slot * .071), (.128, .019, .021), bronze)
    for z in (12.31, 13.465, 14.695, 15.925, 17.145, 18.06):
        overhead('Tapered crossbeam', (side * 1.43, 3.105, z), (2.51, .108, .144), rail, .026)
        overhead('Beam flange', (side * 1.43, 3.05, z), (2.35, .013, .065), graphite)
        for x in (.38, 2.48):
            overhead('Beam shoe', (side * x, 3.061, z), (.286, .094, .186), graphite, .018)
    for z in (13.15, 14.7, 16.25, 17.5):
        overhead('Diffuser surround', (side * .119, 3.025, z), (.067, .019, 1.046), rubber)
        overhead('Amber edge', (side * .119, 3.014, z), (.028, .008, .957), lamp)

bpy.context.view_layer.update()
if __name__ == '__main__':
    # Standalone inspection copy. The master on disk is never overwritten.
    out = Path(__file__).resolve().parents[2] / 'artifacts' / 'cabin-access.blend'
    out.parent.mkdir(exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out), copy=True, compress=True)
