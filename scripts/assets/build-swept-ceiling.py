"""Fit swept, stepped ribs to the bridge review copy. Export only ceiling batches."""
from pathlib import Path
from collections import defaultdict
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/assets/ceiling-performance'
bpy.ops.wm.open_mainfile(filepath=str(OUT / 'bridge-ceiling-review.blend'))
bpy.context.preferences.filepaths.save_version = 0
batches = [bpy.data.objects[f'APPROVED_CEILING_{i}'] for i in range(11)]
parts = defaultdict(list)


def rail(slot, stations, width, height):
    # Stations follow the sweep of one half of the arch, bottom edge first.
    # Chamfered section catches the window reflection even at grazing angles.
    w = width / 2
    c = min(.032, w*.36, height*.32)
    profile = [(-w+c, 0), (w-c, 0), (w, c), (w, height),
               (-w, height), (-w, c)]
    vertices = [(x, y+dy, z+dz) for x, y, z in stations for dy, dz in profile]
    faces = [tuple(reversed(range(6))), tuple(range(len(vertices)-6, len(vertices)))]
    for row in range(0, len(vertices)-6, 6):
        for i in range(6):
            a, b = row+i, row+(i+1)%6
            faces.append((a, b, b+6, a+6))
    if stations[0][0] > stations[-1][0]:
        faces = [tuple(reversed(f)) for f in faces]
    parts[slot].append((vertices, faces))


for y, z, extent in [(1.22, 3.04, 3.81), (2.65, 3.04, 3.72),
                     (4.43, 2.97, 3.38), (6.12, 2.85, 2.78)]:
    for side in (-1, 1):
        def path(points, offset=0, drop=0):
            return [(side*x, y+sweep+offset, z-depth-drop) for x, sweep, depth in points]

        # Drop into an armoured shoulder, then rise to clear the side glazing.
        shoulder = [(.28, .01, .015), (.57, -.14, .145),
                    (.86, -.14, .145), (1.18, -.08, .058),
                    (extent-.66, .04, .058), (extent-.18, .16, .30),
                    (extent, .16, .30)]
        rail(7, path(shoulder), .265, .20)
        rail(8, path(shoulder, -.108, .009), .048, .045)
        rail(9, path(shoulder[1:], .016, .012), .128, .024)
        rail(6, path([(1.22, -.075, .058), (extent-.72, .034, .058)], .016, .016), .042, .012)
        rail(5, path([(.603, -.14, .145), (.826, -.14, .145)], .016, .017), .055, .013)
        for i in range(3):
            x = .90 + .075*i
            rail(8, path([(u, -.14+(u-.86)*.1875, .145-(u-.86)*.271875)
                          for u in (x, x+.032)], .016, .019), .108, .024)

# Keep the authored normals of the underlying model. Join only matching finishes.
for slot, pieces in parts.items():
    target = batches[slot]
    inverse = target.matrix_world.inverted()
    vertices, faces = [], []
    for points, polygons in pieces:
        start = len(vertices)
        vertices.extend(inverse @ Vector(p) for p in points)
        faces.extend(tuple(start+i for i in face) for face in polygons)
    mesh = bpy.data.meshes.new('Swept rib inserts')
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(target.data.materials[0])
    obj = bpy.data.objects.new('Rib inserts', mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.matrix_world = target.matrix_world.copy()
    bpy.ops.object.select_all(action='DESELECT')
    target.select_set(True)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()

bpy.ops.object.select_all(action='DESELECT')
for obj in batches:
    obj.select_set(True)
    obj.data.materials[0].use_backface_culling = False
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'bridge-swept-ribs.blend'))
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'node_modules/.cache/swept.glb'),
                          export_format='GLB', use_selection=True, use_active_scene=True, export_yup=True,
                          export_animations=False, export_cameras=False, export_lights=False)

