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


# The floor generator reads these centres from the saved Blender scene.
bpy.context.scene['deck_light_tracks'] = [
    [(start+end)/2, track] for start, end, _, _, track in bays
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



# Vent boxes on the broad forward panels follow the rise of each bay.
# The two aft grilles already have blades. Fit the same retaining rails
# to those openings and leave the existing blades in place.
vents = [
    (1.03, .46, .75, .59), (1.03, 1.922, .75, .59),
    (1.06, 3.54, .59, .76), (.965, 5.27, .52, .69), (.83, 6.68, .405, .42),
]


def section(bay, center, length):
    start, end, near, far, track = bay
    a, b = center-length/2, center+length/2
    slope = (far-near)/(end-start)
    return a, b, near+slope*(a-start), near+slope*(b-start), track


for row, (axis, center, width, run) in enumerate(vents):
    bay = bays[row]
    frame = section(bay, center, run)
    for side in (-1, 1):
        x = axis*side
        if row >= 2:
            cartridge(frame, 1, x, width, .082, .114, 0, .011)
            count = 8 if row < 4 else 5
            for j in range(count):
                slat = section(bay, center+run*((j+.5)/count-.5), .032)
                cartridge(slat, 4, x, width-.064, .042, .084, 0, .006)
        # Two satin runners, a central rib and flush end stops.
        for sign in (-1,1):
            cartridge(frame, edge, x+sign*(width/2+.008), .035, .084, .097, .008, .006)
            cap = section(bay, center+sign*(run/2+.012), .038)
            cartridge(cap, shell, x, width+.055, .081, .102, 0, .007)
            cartridge(cap, edge, x, width*.41, .025, .091, .007, .003)
        cartridge(frame, edge, x, .025, .066, .078, -.012, .004)
        # Stepped inspection recess beside the grille, kept clear of the lens.
        hatch = section(bay, center, run*.89)
        path = side*(axis+width/2+.155)
        cartridge(hatch, seal, path, .177, .065, .126, 0, .012)
        cartridge(hatch, edge, path, .128, .035, .114, .035, .009)
        cartridge(hatch, shell, path, .097, .019, .107, .061, .004)
        for sign in (-1,1):
            catch = section(bay, center+run*.26*sign, .036)
            cartridge(catch, edge, path, .052, .019, .098, 0, .006)
        # Pair of slim rails with dark recesses bordering the central spine.
        cartridge(bay, seal, side*.292, .077, .192, -.005, .078, .009)
        cartridge(bay, edge, side*.292, .023, .028, -.016, .11, .005)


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


# The same image stores the indirect light in plan view and the diffuser
# profile in a separate strip. All values below are linear light.
width, height, strip = 640, 704, 64
y, x = np.mgrid[:height, :width].astype(np.float32)
x = abs((x+.5)*10/width-5)
y = (y+.5)*11/height-2.4
warm = np.zeros_like(x)
cool = np.zeros_like(x)
for row, (start, end, _, _, track) in enumerate(bays):
    dy = np.maximum(0, abs(y-(start+end)/2)-(end-start)/2+.10)
    for axis in (0, track):
        d = np.hypot(np.maximum(0, abs(x-axis)-.076), dy)
        warm += .79*np.exp(-d/.093) + .15*np.exp(-d/.39)
        # Fine edge glints along machined channels.
        warm += .13*np.exp(-((d-.107)/.023)**2)
    if row in (1,2,3):
        cool += .075*np.exp(-np.hypot(x-.435, dy)/.095)
    if row < 4:
        d = np.hypot(np.maximum(0, abs(x-1.97)-.75), y-end-.09)
        warm += .33*np.exp(-d/.117)
        cool += .095*np.exp(-np.hypot(x-.71, y-end)/.13)

for axis, center, w, run in vents:
    u, v = abs(x-axis), abs(y-center)
    border = np.maximum(u-w/2, v-run/2)
    warm += .12*np.exp(-(border/.028)**2)
    # Staggered perforations appear between the real louvres.
    holes = np.hypot((x+.03*(np.floor(y/.055)%2))%.06-.03, y%.055-.0275)
    inside = (border<-.018)
    warm[inside] *= .25
    warm[inside & (holes>.022)] += .074
    warm += .18*np.exp(-((v-run*.48)/.077)**2-(u/(w*.4))**2)
    # Contact shadow around the side catches.
    latch = np.maximum(abs(x-axis-w/2-.155)-.087, v-run*.445)
    warm += .105*np.exp(-((latch+.022)/.015)**2)
    warm[abs(latch)<.01] *= .2

pixels = np.ones((height+strip,width,4), np.float32)
rgb = ([.016,.017,.021] + warm[:,:,None]*[1,.47,.108]
       + cool[:,:,None]*[.018,.84,.91])
# Tiny machining marks, attenuated at distance by mipmaps.
grain = np.random.default_rng(82).normal(1, .037, (height,1,1))
pixels[:height,:,:3] = rgb*grain
t, s = np.mgrid[:strip,:width].astype(np.float32)
s = abs((s+.5)/width*2-1)
t = abs((t+.5)/strip*2-1)
core = np.clip(1-s**8, 0, 1)*np.clip(1-t**3, 0, 1)
pixels[height:,:,:3] = [.44,.115,.008] + core[:,:,None]*[.56,.425,.079]
pixels[:,:,:3] = np.clip(pixels[:,:,:3], 0, 1)**(1/2.2)
image = bpy.data.images.new('Bridge / Golden indirect light', width, height+strip, alpha=False)
image.pixels.foreach_set(pixels.ravel())
image.pack()


def lens_uv(obj, uv):
    # Each sealed lamp has its own footprint. Orient the long axis along U,
    # including the transverse lights on the swept ribs.
    mesh = obj.data
    neighbors = [[] for _ in mesh.vertices]
    for edge_item in mesh.edges:
        a, b = edge_item.vertices
        neighbors[a].append(b)
        neighbors[b].append(a)
    points = [obj.matrix_world @ v.co for v in mesh.vertices]
    pending = set(range(len(points)))
    coords = {}
    while pending:
        group = [pending.pop()]
        for i in group:
            for j in neighbors[i]:
                if j in pending:
                    pending.remove(j)
                    group.append(j)
        # Principal axes of the lens account for the sweep on the crossbars.
        xy = np.array([points[i][:2] for i in group])
        _, axes = np.linalg.eigh(np.cov(xy.T))
        projected = xy @ axes
        local = (projected-projected.min(axis=0))/np.maximum(np.ptp(projected,axis=0),1e-6)
        for i, (v, u) in zip(group, local):
            coords[i] = (.004+u*.992, (height+3+v*(strip-6))/(height+strip))
    for loop in mesh.loops:
        uv.data[loop.index].uv = coords[loop.vertex_index]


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
    if index in (0, 1, 2, 3, lamp, 7, 8, 10):
        uv = mesh.uv_layers.new(name='Indirect')
        if index == lamp:
            lens_uv(obj, uv)
        else:
            for loop in mesh.loops:
                p = obj.matrix_world @ mesh.vertices[loop.vertex_index].co
                uv.data[loop.index].uv = ((p.x+5)/10, (p.y+2.4)/11*height/(height+strip))
        texture = mat.node_tree.nodes.new('ShaderNodeTexImage')
        texture.image = image
        texture.location = (-460, -300)
        mat.node_tree.links.new(texture.outputs['Color'], shader.inputs['Emission Color'])
        strength, roughness = ((.93,.34) if index in (3,8) else
                               (.44,.43) if index in (0,7) else
                               (.30,.50) if index == 1 else
                               (.49,.52))
        shader.inputs['Emission Strength'].default_value = strength
        shader.inputs['Roughness'].default_value = roughness
    if index == lamp:
        mat.name = 'CEILING_RUNTIME / Opal amber lens'
        shader.inputs['Base Color'].default_value = (.56,.235,.018,1)
        shader.inputs['Emission Strength'].default_value = 1.62
    # Matte panels, recesses and opal lenses already have complete baked
    # lighting. Reserve the live specular response for flanges and beams.
    if index in (1, 2, lamp, 10):
        mat.name = 'CEILING_RUNTIME BAKED / ' + mat.name.split(' / ')[-1]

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
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'bridge-gold.blend'))
bpy.ops.export_scene.gltf(filepath=str(CACHE / 'bridge-gold.glb'), export_format='GLB',
                          use_selection=True, use_active_scene=True, export_yup=True,
                          export_animations=False, export_cameras=False, export_lights=False)
