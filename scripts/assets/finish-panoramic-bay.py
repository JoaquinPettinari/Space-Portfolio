"""Blender -b docs/assets/panoramic-bay/panoramic-bay-v2.blend -P this-file.py"""
from pathlib import Path
import runpy

import bmesh
import bpy


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'docs/assets/panoramic-bay'
assert Path(bpy.data.filepath).resolve() == SOURCE / 'panoramic-bay-v2.blend'
v2 = runpy.run_path(str(Path(__file__).with_name('revise-panoramic-bay-live.py')))
bay = bpy.data.collections[v2['NAME']]
length = v2['LENGTH']
alloy = 'Graphite structural alloy'
rubber = 'Black glazing gaskets'
steel = 'Machined edge steel'
enamel = 'Off-white ceramic housings'
lamp = 'Amber diffuser'
glass = 'Blue-grey glazing V2'


def finish(name, color, metal, roughness, emission=0):
    material = bpy.data.materials[name]
    node = material.node_tree.nodes['Principled BSDF']
    material.diffuse_color = (*color, 1)
    for key, value in [('Base Color', (*color, 1)), ('Metallic', metal),
                       ('Roughness', roughness), ('Emission Color', (*color, 1)),
                       ('Emission Strength', emission)]:
        node.inputs[key].default_value = value


def box(name, at, size, material, bevel=0, group='ROOF'):
    return v2['box'](name, at, size, material, group, bevel)


def rib(name, side, z, a, b, width, depth, material, bevel=0):
    v2['beam'](name, (side*a[0], a[1], z), (side*b[0], b[1], z),
               width, depth, material, 'STRUCTURE', bevel)


# Work only on the live module in this background copy. Preserve the deck,
# windows, exterior rails and the three-section collision profile.
for obj in list(bay.objects):
    if obj.get('assembly') in ('ROOF', 'ROOF_GLASS'):
        bpy.data.objects.remove(obj, do_unlink=True)
    elif obj.name.startswith('V2 GLASS side facet'):
        # Extend each glazing edge into the longitudinal channels.
        obj.scale.x *= 1.009
        obj.scale.z *= 1.024
    elif obj.name.startswith('V2 gasket side facet'):
        obj.modifiers.clear()

finish(alloy, (.087, .105, .125), .47, .41, .055)
finish(steel, (.32, .32, .30), .58, .35, .04)
finish(enamel, (.255, .245, .224), .38, .38, .075)
finish(lamp, (1, .565, .246), .05, .38, 2.15)

# A single sealed skylight seats inside both longitudinal light channels.
box('Panoramic skylight', (0, 3.20, 0), (2.12, .012, length-.19), glass, group='ROOF_GLASS')
for side in (-1, 1):
    box('Lower pressure return', (side*1.65, .016, 0), (.13, .155, length), alloy,
        group='STRUCTURE')
    box('Guide shoe', (side*1.558, -.014, 0), (.108, .069, length), rubber, group='FLOOR')
    box('Sill edge', (side*1.594, .098, 0), (.019, .043, length-.21), steel,
        group='STRUCTURE')
    box('Roof channel', (side*1.294, 3.177, 0), (.655, .152, length), alloy, .014)
    box('Skylight gasket', (side*.957, 3.158, 0), (.06, .107, length-.16), rubber)
    box('Skylight lip', (side*.957, 3.098, 0), (.041, .026, length-.18), steel, .005)
    box('Service grille', (side*1.054, 3.099, 0), (.122, .022, 1.52), rubber)
    for i in range(-8, 9):
        box('Louvre', (side*1.054, 3.083, i*.083), (.095, .016, .025), steel)
    box('Light cassette', (side*1.352, 3.09, 0), (.429, .115, 1.634), enamel, .024)
    box('Recess', (side*1.352, 3.031, 0), (.353, .034, 1.518), rubber, .008)
    box('Reflector', (side*1.352, 3.011, 0), (.268, .015, 1.432), steel)
    box('Warm lens', (side*1.352, 3.001, 0), (.218, .016, 1.337), lamp, .004)
    for end in (-1, 1):
        z = end*(length/2-.073)
        # Half ribs butt together at the module boundary. No coincident faces
        # visible from inside the passage and no posts across the glazing.
        box('Lamp lock', (side*1.352, 3.007, end*.714), (.304, .038, .075), alloy, .007)
        rib('Upper knee', side, z, (1.395, 3.131), (1.99, 2.366), .184, .143, alloy, .018)
        rib('Knee flange', side, z, (1.396, 3.002), (1.895, 2.37), .048, .117, steel, .006)
        rib('Vertical flange', side, z, (1.964, .817), (1.964, 2.403), .054, .118, enamel, .009)
        rib('Lower knee', side, z, (1.574, .114), (1.963, .86), .128, .14, alloy, .012)
        for y in (.865, 2.375):
            box('Frame splice', (side*1.935, y, z), (.143, .216, .144), alloy, .016, 'STRUCTURE')
            box('Splice insert', (side*1.857, y, z), (.017, .108, .082), steel, group='STRUCTURE')
        box('Marker recess', (side*1.931, 2.036, z), (.031, .341, .096), rubber, group='STRUCTURE')
        box('Amber marker', (side*1.912, 2.036, z), (.013, .26, .034), lamp, group='STRUCTURE')

for end in (-1, 1):
    z = end*(length/2-.073)
    box('Transverse arch', (0, 3.166, z), (3.30, .208, .146), alloy, .018)
    box('Lower flange', (0, 3.044, z), (2.956, .054, .121), enamel, .011)
    box('Crosshead', (0, 3.01, z), (.85, .055, .144), rubber, .012)
    box('Crosshead trim', (0, 2.98, z), (.675, .013, .071), steel)
    box('Cross light', (0, 2.969, z), (.586, .013, .037), lamp)

# Correct the inward faces of the original boxes as well. Use one bevel
# segment for metal edges. Everything is a closed solid except the clear view.
for obj in bay.objects:
    obj.name = obj.name.replace('V2 ', 'V3 ', 1)
    for modifier in obj.modifiers:
        if modifier.type == 'BEVEL':
            modifier.segments = 1
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    mat = obj.data.materials[0]
    mat.use_backface_culling = mat.name != glass

bay.name = 'Panoramic Bay V3'
bpy.context.scene['integration'] = 'V3 / 3 native bays / sealed roof and sill'
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / 'panoramic-bay-v3.blend'))

# Batch the evaluated meshes in a temporary scene, leaving the saved parts editable.
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
groups = {}
for obj in bay.objects:
    evaluated = obj.evaluated_get(deps)
    data = evaluated.to_mesh()
    key = (obj['assembly'], obj.data.materials[0])
    vertices, faces = groups.setdefault(key, ([], []))
    offset = len(vertices)
    vertices.extend(tuple(obj.matrix_world @ v.co) for v in data.vertices)
    faces.extend(tuple(offset+i for i in p.vertices) for p in data.polygons)
    evaluated.to_mesh_clear()

export = bpy.data.scenes.new('Export V3')
bpy.context.window.scene = export
for (assembly, mat), (vertices, faces) in groups.items():
    data = bpy.data.meshes.new('V3 ' + assembly)
    data.from_pydata(vertices, [], faces)
    data.update()
    data.materials.append(mat)
    export.collection.objects.link(bpy.data.objects.new('V3_' + assembly + '__' + mat.name, data))
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/cruz-del-sur-panoramic-bay.glb'),
                         use_active_scene=True, export_format='GLB', export_animations=False,
                         export_lights=False, export_cameras=False)
