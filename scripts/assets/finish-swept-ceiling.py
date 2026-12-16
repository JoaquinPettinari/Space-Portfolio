"""Detail the swept roof in Blender. Run with --background --factory-startup."""
from pathlib import Path
from collections import defaultdict
import bpy
import bmesh
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/assets/ceiling-performance'
CACHE = ROOT / 'node_modules/.cache'
CACHE.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(OUT / 'bridge-swept-ribs.blend'))
bpy.context.preferences.filepaths.save_version = 0
batches = [bpy.data.objects[f'APPROVED_CEILING_{i}'] for i in range(11)]
shell, edge, seal, cyan, lamp = 7, 8, 9, 5, 6
parts = defaultdict(list)

# Y start/end, underside height at both ends, lateral luminaire centre.
bays = [
    (-.14, 1.08, 3.04, 3.04, 2.31),
    (1.36, 2.50, 3.04, 3.04, 2.31),
    (2.83, 4.25, 3.04, 2.94, 2.24),
    (4.60, 5.94, 2.92, 2.82, 1.96),
    (6.32, 7.04, 2.80, 2.72, 1.56),
    (7.58, 8.25, 2.65, 2.57, 1.26),
]


def cartridge(bay, slot, x, width, height, offset, trim, bevel):
    """Octagonal plan with a chamfer at the visible lower rim."""
    start, end, near, far, _ = bay
    w = width / 2
    length = (end-start)/2 - trim
    c = min(w*.55, length*.35, .055)
    vertices = []
    for inset, dz in [(bevel, 0), (0, bevel), (0, height)]:
        a, b = w-inset, length-inset
        for dx, dy in [(-a+c,-b), (a-c,-b), (a,-b+c), (a,b-c),
                       (a-c,b), (-a+c,b), (-a,b-c), (-a,-b+c)]:
            y = (start+end)/2 + dy
            z = near + (far-near)*(y-start)/(end-start)
            vertices.append((x+dx, y, z+offset+dz))
    faces = [tuple(reversed(range(8))), tuple(range(16,24))]
    for base in (0, 8):
        for j in range(8):
            a, b = base+j, base+(j+1)%8
            faces.append((a,b,b+8,a+8))
    parts[slot].append((vertices, faces))


for row, bay in enumerate(bays):
    track = bay[4]
    # Centre spine with replaceable lens and two raised, brushed shoulders.
    cartridge(bay, shell, 0, .49, .19, -.032, .006, .035)
    cartridge(bay, seal, 0, .322, .035, -.050, .035, .012)
    cartridge(bay, lamp, 0, .154, .025, -.064, .118, .009)
    # Retaining collars and recessed side channels on the existing spine.
    start, end, near, far, _ = bay
    for t in (.22, .78):
        y = start + t*(end-start)
        h = near + t*(far-near)
        collar = (y-.022, y+.022, h, h, 0)
        cartridge(collar, edge, 0, .346, .028, -.073, 0, .005)
    for side in (-1,1):
        cartridge(bay, edge, side*.111, .016, .016, -.057, .115, .003)
        cartridge(bay, edge, side*.186, .036, .04, -.051, .027, .008)
        cartridge(bay, shell, side*track, .39, .17, .004, .008, .029)
        cartridge(bay, seal, side*track, .286, .035, -.013, .05, .009)
        cartridge(bay, lamp, side*track, .128, .021, -.021, .14, .006)
        for sign in (-1,1):
            cartridge(bay, edge, side*track+sign*.104, .019, .022, -.018, .112, .004)
        if row in (1, 2, 3):
            # Status inlays set apart from the warm reading lights.
            cartridge(bay, seal, side*.435, .113, .19, .025, .12, .012)
            cartridge(bay, cyan, side*.435, .038, .018, .017, .20, .006)


for slot, pieces in parts.items():
    target = batches[slot]
    inverse = target.matrix_world.inverted()
    points, faces = [], []
    for vertices, polygons in pieces:
        n = len(points)
        points.extend(inverse @ Vector(p) for p in vertices)
        faces.extend(tuple(n+i for i in f) for f in polygons)
    mesh = bpy.data.meshes.new('Recessed luminaires')
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(target.data.materials[0])
    obj = bpy.data.objects.new('Cartridge inserts', mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.matrix_world = target.matrix_world.copy()
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()


# One shared planar irradiance map. Integrate light around the lenses offline
# so it follows the existing power fade without real-time lights or bloom.
size = 384
y, x = np.mgrid[0:size, 0:size].astype(np.float32)
x = abs((x+.5)*10/size-5)
y = (y+.5)*11/size-2.4
warm = np.zeros_like(x)
cool = np.zeros_like(x)
for row, (start, end, _, _, track) in enumerate(bays):
    dy = np.maximum(0, abs(y-(start+end)/2)-(end-start)/2+.10)
    for axis in (0, track):
        d = np.hypot(np.maximum(0, abs(x-axis)-.09), dy)
        warm += .53*np.exp(-d/.091) + .105*np.exp(-d/.31)
    if row in (1,2,3):
        cool += .10*np.exp(-np.hypot(x-.435, dy)/.09)
    if row < 4:
        # Crossbeam strips terminate before the angled outer shoulders.
        d = np.hypot(np.maximum(0, abs(x-1.97)-.75), y-end-.09)
        warm += .19*np.exp(-d/.10)
        cool += .17*np.exp(-np.hypot(x-.71, y-end)/.13)
pixels = np.ones((size,size,4), np.float32)
pixels[:,:,:3] = ([.008,.010,.012] + warm[:,:,None]*[1,.40,.12]
                  + cool[:,:,None]*[.015,.91,.91])
image = bpy.data.images.new('Bridge indirect light', size, size, alpha=False,
                            float_buffer=True)
image.pixels.foreach_set(pixels.ravel())
image.filepath_raw = str(CACHE / 'bridge-indirect.png')
image.file_format = 'PNG'
image.save()
image.pack()

for index, obj in enumerate(batches):
    mesh = obj.data
    mat = mesh.materials[0]
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for uv in list(mesh.uv_layers):
        mesh.uv_layers.remove(uv)
    # The imported GLB splits faces at normal/UV seams. Rebuild closed solids
    # before culling backfaces. Keep the bevels and hard breaks in the profile.
    bpy.context.view_layer.objects.active = obj
    if mesh.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
    assert all(e.is_manifold for e in bm.edges), obj.name
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.normal_update()
    assert all(e.is_contiguous for e in bm.edges), obj.name
    for edge_item in bm.edges:
        edge_item.smooth = edge_item.calc_face_angle() < .61
    for face in bm.faces:
        face.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    # Collapse short bevel segments by quadric error, keeping the broad
    # panel inserts intact. Angle-only simplification distorts long flanges.
    if index != 10:
        reducer = obj.modifiers.new('Bevel detail', 'DECIMATE')
        reducer.ratio = .44
        bpy.ops.object.modifier_apply(modifier=reducer.name)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        assert all(e.is_manifold and e.is_contiguous for e in bm.edges), obj.name
        bm.free()
    mat.use_backface_culling = True
    if index in (0, 2, 3, 7, 8, 10):
        uv = mesh.uv_layers.new(name='Indirect')
        for loop in mesh.loops:
            p = obj.matrix_world @ mesh.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = ((p.x+5)/10, (p.y+2.4)/11)
        texture = mat.node_tree.nodes.new('ShaderNodeTexImage')
        texture.image = image
        texture.location = (-460, -300)
        mat.node_tree.links.new(texture.outputs['Color'], shader.inputs['Emission Color'])
        strength, roughness = ((.93,.34) if index in (3,8) else
                               (.39,.46) if index in (0,7) else (.53,.55))
        shader.inputs['Emission Strength'].default_value = strength
        shader.inputs['Roughness'].default_value = roughness
    if index == lamp:
        mat.name = 'CEILING_RUNTIME / Opal amber lens'
        shader.inputs['Base Color'].default_value = (1,.57,.29,1)
        shader.inputs['Emission Color'].default_value = (1,.46,.17,1)
        shader.inputs['Emission Strength'].default_value = 2.15

bpy.ops.object.select_all(action='DESELECT')
for obj in batches:
    obj.select_set(True)
# Open the review copy looking along the new spine. This camera stays in Blender.
camera = bpy.context.scene.camera
camera.location = (0, -1.32, 1.70)
camera.rotation_euler = (Vector((0, 2.5, 3.2)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.lens = 17
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.type = 'MATERIAL'
        view.region_3d.view_perspective = 'CAMERA'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'bridge-optics.blend'))
bpy.ops.export_scene.gltf(filepath=str(CACHE / 'bridge-optics.glb'), export_format='GLB',
                          use_selection=True, use_active_scene=True, export_yup=True,
                          export_animations=False, export_cameras=False, export_lights=False)
