"""Export the approved relay and retire only complete components of its old niche.

Run in the disconnected placement Blender file. The source scene is never saved.
Runtime cables/status belong to the app; plugs are exported in their seated pose.
"""
from collections import defaultdict
from pathlib import Path
import bpy
import json
import struct
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/assets/relay-panel'
source = bpy.context.scene
assert Path(bpy.data.filepath).name == 'cruz-del-sur-relay-port-disconnected.blend'
active = bpy.context.view_layer.objects.active
selected = list(bpy.context.selected_objects)
dg = bpy.context.evaluated_depsgraph_get()
excluded = {'RELAY / Fault', 'RELAY / Fault badge', 'RELAY / Circuit count', 'RELAY / Restore button outline', 'RELAY / Restore label'}
# The maintenance cover is removable: its open leaf blocks the plugs from the
# visitor's approach. Keep the recessed housing and fixed hinges, not the leaf.
objects = [o for o in source.objects if o.type in {'MESH', 'CURVE', 'FONT'}
           and any(c.name.startswith('RELAY / 0') and not c.name.startswith('RELAY / 06') for c in o.users_collection)
           and o.name not in excluded and 'patch lead' not in o.name
           and not (o.parent and o.parent.name == 'RELAY / Door hinge pivot')]
materials = {}
groups = defaultdict(list)
temp = bpy.data.scenes.new('TEMP relay runtime export')
report = {'source': Path(bpy.data.filepath).name, 'coordinateSpace': 'World Y-up; no offset', 'sourceObjects': len(objects)}
try:
    for original in objects:
        # Reduce sub-pixel rounding on an isolated copy, never the authored source.
        preview = original.copy()
        if original.type in {'FONT', 'CURVE'}:
            preview.data = original.data.copy()
            preview.data.resolution_u = 3
            preview.data.bevel_resolution = 1
            if original.type == 'FONT':
                preview.data.extrude = 0
                preview.data.bevel_depth = 0
        for modifier in preview.modifiers:
            if modifier.type == 'BEVEL':
                modifier.segments = 1
        source.collection.objects.link(preview)
        bpy.context.view_layer.update()
        mesh = bpy.data.meshes.new_from_object(preview.evaluated_get(dg), depsgraph=dg)
        curve = preview.data if original.type in {'FONT', 'CURVE'} else None
        bpy.data.objects.remove(preview, do_unlink=True)
        if curve and curve.users == 0:
            bpy.data.curves.remove(curve)
        transform = original.matrix_world.copy()
        channel = None
        if original.parent and original.parent.name.endswith('drag control'):
            control = original.parent
            channel = control['channel']
            delta = Vector(control['connected_position']) - control.location
            delta = control.parent.matrix_world.to_3x3() @ delta
            transform = Matrix.Translation(delta) @ transform
        mesh.transform(transform)
        # Close the installation to the adjacent portal/display and ceiling.
        # Authoring objects remain unchanged; only this isolated runtime mesh is fitted.
        if original.name == 'RELAY / Port flush replacement wall':
            for vertex in mesh.vertices:
                vertex.co.x = -2.65 + (vertex.co.x + 2.65) * (1.60 / 1.43)
                vertex.co.z *= 3.35 / 2.94
        elif original.name.startswith('RELAY / Flush wall edge seam'):
            shift = -.085 if original.matrix_world.translation.x < -2.65 else .085
            for vertex in mesh.vertices:
                vertex.co.x += shift
                vertex.co.z *= 3.35 / 2.94
        elif original.name == 'RELAY / Port wall kick rail':
            for vertex in mesh.vertices:
                vertex.co.x = -2.65 + (vertex.co.x + 2.65) * (1.59 / 1.42)
        elif original.name == 'RELAY / Port wall top guide':
            for vertex in mesh.vertices:
                vertex.co.z += .41
        for i, original_mat in enumerate(mesh.materials):
            if original_mat not in materials:
                mat = bpy.data.materials.new('RELAY_RUNTIME ' + original_mat.name)
                mat.use_nodes = True
                shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
                old = next(n for n in original_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
                for key in ('Base Color', 'Metallic', 'Roughness', 'Emission Color', 'Emission Strength'):
                    shader.inputs[key].default_value = old.inputs[key].default_value
                materials[original_mat] = mat
            mesh.materials[i] = materials[original_mat]
        obj = bpy.data.objects.new(original.name, mesh)
        temp.collection.objects.link(obj)
        groups[(channel or 'static', tuple(m.name for m in mesh.materials))].append(obj)
    bpy.context.window.scene = temp
    for index, ((channel, _), parts) in enumerate(groups.items()):
        bpy.ops.object.select_all(action='DESELECT')
        for part in parts:
            part.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        parts[0].name = f'RELAY_{channel}_{index}'
        if channel != 'static':
            parts[0]['relay_channel'] = channel
    bpy.ops.object.select_all(action='SELECT')
    target = ROOT / 'public/models/cruz-del-sur-relay-panel.glb'
    bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB', use_selection=True,
                             use_active_scene=True, export_yup=True, export_extras=True,
                             export_animations=False, export_lights=False, export_cameras=False)
    report.update(bytes=target.stat().st_size, batches=len(groups),
                  triangles=sum(len(p.vertices)-2 for o in temp.objects for p in o.data.polygons),
                  materialAdaptation='PBR colors/metal/roughness and geometric bevels preserved. Procedural micro-bump not exported.',
                  lightsExported=False, runtimeCables=True,
                  removableServiceCoverExported=False,
                  wallBoundsYUp=[[-3.45, 0, 2.195], [-1.85, 3.35, 2.285]])
finally:
    bpy.context.window.scene = source
    for o in list(temp.objects):
        mesh = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)
    bpy.data.scenes.remove(temp)
    for mat in materials.values():
        if mat.users == 0:
            bpy.data.materials.remove(mat)
    for o in selected:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active

# Index-only GLB rewrite retains every image, attribute, UV and material byte.
old_path = ROOT / 'public/models/cruz-del-sur-transition-galley-ready.glb'
raw = old_path.read_bytes()
size = struct.unpack_from('<I', raw, 12)[0]
document = json.loads(raw[20:20+size])
binary = raw[28+size:]
for node in document['nodes']:
    assert not any(key in node for key in ('translation', 'rotation', 'scale', 'matrix')), 'Expected baked world vertices'
boxes = []
for o in bpy.data.collections['ARCHIVE / Replaced port double niche - hidden'].objects:
    points = [o.matrix_world @ Vector(v) for v in o.bound_box]
    points = [(p.x, p.z, -p.y) for p in points]
    boxes.append(([min(p[i] for p in points)-.007 for i in range(3)],
                  [max(p[i] for p in points)+.007 for i in range(3)]))

def read_accessor(index, width):
    accessor = document['accessors'][index]
    view = document['bufferViews'][accessor['bufferView']]
    assert not view.get('byteStride')
    code = {5126:'f', 5125:'I', 5123:'H'}[accessor['componentType']]
    return struct.unpack_from('<'+code*(accessor['count']*width), binary,
                              view.get('byteOffset', 0)+accessor.get('byteOffset', 0))

removed = 0
removed_components = 0
chunks = bytearray(binary)
for mesh in document['meshes']:
    for primitive in mesh['primitives']:
        indices = read_accessor(primitive['indices'], 1)
        vertices = read_accessor(primitive['attributes']['POSITION'], 3)
        parent = list(range(len(vertices)//3))
        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i
        def union(a, b):
            parent[find(a)] = find(b)
        # UV and normal seams split indices but still belong to one physical part.
        weld = {}
        for i in range(len(parent)):
            key = tuple(round(v, 5) for v in vertices[i*3:i*3+3])
            if key in weld:
                union(i, weld[key])
            else:
                weld[key] = i
        for i in range(0, len(indices), 3):
            union(indices[i], indices[i+1]); union(indices[i], indices[i+2])
        bounds = {}
        for i in set(indices):
            key = find(i)
            p = vertices[i*3:i*3+3]
            lo, hi = bounds.setdefault(key, ([float('inf')]*3, [float('-inf')]*3))
            for axis in range(3):
                lo[axis] = min(lo[axis], p[axis]); hi[axis] = max(hi[axis], p[axis])
        drop = {key for key, (lo, hi) in bounds.items() if any(
            all(a[i] <= lo[i] and hi[i] <= b[i] for i in range(3)) for a,b in boxes)}
        kept = [v for i in range(0, len(indices), 3) if find(indices[i]) not in drop for v in indices[i:i+3]]
        if len(kept) == len(indices):
            continue
        removed += (len(indices)-len(kept))//3
        removed_components += len(drop)
        while len(chunks) % 4:
            chunks.append(0)
        payload = struct.pack('<'+'I'*len(kept), *kept)
        view = len(document['bufferViews'])
        document['bufferViews'].append({'buffer':0, 'byteOffset':len(chunks), 'byteLength':len(payload), 'target':34963})
        primitive['indices'] = len(document['accessors'])
        document['accessors'].append({'bufferView':view, 'componentType':5125, 'count':len(kept), 'type':'SCALAR'})
        chunks.extend(payload)
    mesh['primitives'] = [p for p in mesh['primitives'] if document['accessors'][p['indices']]['count']]
# Keep node indices stable, including original empty material nodes.
for node in document['nodes']:
    if 'mesh' in node and not document['meshes'][node['mesh']]['primitives']:
        del node['mesh']
remap = {i: new for new, i in enumerate(i for i, mesh in enumerate(document['meshes']) if mesh['primitives'])}
document['meshes'] = [mesh for mesh in document['meshes'] if mesh['primitives']]
for node in document['nodes']:
    if 'mesh' in node:
        node['mesh'] = remap[node['mesh']]
assert removed > 1000, removed
document['buffers'][0]['byteLength'] = len(chunks)
encoded = json.dumps(document, separators=(',', ':')).encode()
encoded += b' ' * ((-len(encoded)) % 4)
data = struct.pack('<4sII', b'glTF', 2, 28+len(encoded)+len(chunks))
data += struct.pack('<I4s', len(encoded), b'JSON')+encoded
data += struct.pack('<I4s', len(chunks), b'BIN\0')+chunks
(ROOT / 'public/models/cruz-del-sur-transition-relay-ready.glb').write_bytes(data)
report.update(removedNicheTriangles=removed, removedNicheComponents=removed_components,
              preservedTransitionImages=len(document.get('images', [])), transitionImagesReencoded=False)
(OUT / 'export.json').write_text(json.dumps(report, indent=2)+'\n')
print(report)
