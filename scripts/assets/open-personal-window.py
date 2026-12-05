"""Cut both workstation windows through the imported visual hull, not its collision asset."""
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT / 'public/models/cruz-del-sur-vestibule-envelope-transition-ready.glb'))
parts = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('UNIFIED_RUNTIME_bridge_')]
# Blender Z up. Runtime Z limits -2.75 .. 0.17 map to Blender Y -0.17 .. 2.75.
for obj in parts:
    # Imported batches contain disconnected shells: clip faces directly rather
    # than relying on Boolean volume orientation across the combined mesh.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.transform(obj.matrix_world)
    for x_limits in [(4.3, 5.3), (-5.3, -4.3)]:
        bounds = [x_limits, (-.17, 2.75), (.95, 3.05)]
        for axis, limits in enumerate(bounds):
            for limit in limits:
                point = [0, 0, 0]; point[axis] = limit
                normal = [0, 0, 0]; normal[axis] = 1
                bmesh.ops.bisect_plane(bm, geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
                                      plane_co=point, plane_no=normal, dist=.000001)
        faces = [f for f in bm.faces if all(low-.00001 <= f.calc_center_median()[i] <= high+.00001
                                           for i, (low, high) in enumerate(bounds))]
        bmesh.ops.delete(bm, geom=faces, context='FACES')
    bm.to_mesh(obj.data)
    bm.free()
    obj.matrix_world = Matrix.Identity(4)
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/cruz-del-sur-vestibule-window-ready.glb'), export_format='GLB', export_extras=True)
print('PERSONAL_WINDOW_EXPORTED')
