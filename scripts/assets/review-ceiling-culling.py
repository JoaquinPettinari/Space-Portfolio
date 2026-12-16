"""Run in Blender after importing the current bridge and sculpted-ceiling GLBs.

Audit a temporary welded mesh; never alter authored vertices, normals or UVs.
Write a candidate GLB by changing only doubleSided, preserving its binary chunk.
"""
import bpy
import bmesh
import copy
import hashlib
import json
import struct
from pathlib import Path

ROOT = Path('C:/Users/joaqu/Desktop/Space-Portfolio')
OUT = ROOT / 'docs/assets/ceiling-performance'
OUT.mkdir(parents=True, exist_ok=True)
source = ROOT / 'public/models/cruz-del-sur-sculpted-ceiling.glb'
raw = source.read_bytes()
json_length = struct.unpack_from('<I', raw, 12)[0]
document = json.loads(raw[20:20 + json_length])
original = copy.deepcopy(document)
report = []

for node in document['nodes']:
    if 'mesh' not in node:
        continue
    obj = bpy.context.scene.objects.get(node['name'])
    assert obj is not None and obj.type == 'MESH', node['name']
    mesh = obj.data
    mesh.calc_loop_triangles()
    expected = sum(document['accessors'][p['indices']]['count'] // 3
                   for p in document['meshes'][node['mesh']]['primitives'])
    assert len(mesh.loop_triangles) == expected, 'Import must match runtime asset'
    bm = bmesh.new()
    bm.from_mesh(mesh)
    # GLB splits UV/normal seams. Weld only this disposable topology audit.
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
    bad_edges = sum(not e.is_manifold or not e.is_contiguous for e in bm.edges)
    pending = set(bm.faces)
    volumes = []
    while pending:
        stack = [pending.pop()]
        faces = []
        while stack:
            face = stack.pop()
            faces.append(face)
            for edge in face.edges:
                for neighbour in edge.link_faces:
                    if neighbour in pending:
                        pending.remove(neighbour)
                        stack.append(neighbour)
        origin = faces[0].verts[0].co.copy()
        volume = 0.0
        for face in faces:
            a = face.verts[0].co - origin
            for i in range(1, len(face.verts) - 1):
                volume += a.dot((face.verts[i].co - origin).cross(
                    face.verts[i + 1].co - origin)) / 6
        volumes.append(volume)
    bm.free()
    eligible = (bad_edges == 0 and bool(volumes) and min(volumes) > 1e-13
                and obj.matrix_world.determinant() > 0)
    for primitive in document['meshes'][node['mesh']]['primitives']:
        mat = document['materials'][primitive['material']]
        assert mat.get('alphaMode', 'OPAQUE') == 'OPAQUE'
        mat['doubleSided'] = not eligible
    for material in mesh.materials:
        material.use_backface_culling = eligible
    report.append({'name': obj.name, 'triangles': expected,
                   'closedComponents': len(volumes), 'badEdges': bad_edges,
                   'minimumSignedVolume': min(volumes), 'eligible': eligible})

assert len(report) == 11, 'Review unexpected ceiling revisions explicitly'
patched = copy.deepcopy(document)
patched['materials'] = original['materials']
assert patched == original, 'Only material-sidedness may change'
payload = json.dumps(document, separators=(',', ':')).encode('utf-8')
payload += b' ' * (-len(payload) % 4)
tail = raw[20 + json_length:]
candidate = (struct.pack('<III', 0x46546C67, 2, 20 + len(payload) + len(tail))
             + struct.pack('<II', len(payload), 0x4E4F534A) + payload + tail)
(OUT / 'ceiling-candidate.glb').write_bytes(candidate)
(OUT / 'ceiling-before.glb').write_bytes(raw)
(OUT / 'validation.json').write_text(json.dumps({
    'sourceSha256': hashlib.sha256(raw).hexdigest(),
    'candidateSha256': hashlib.sha256(candidate).hexdigest(),
    'binaryChunkUnchanged': True, 'weldAuditToleranceMeters': 1e-6,
    'geometryChanged': False, 'lightsChanged': False, 'meshes': report,
}, indent=2), encoding='utf-8')
print(json.dumps({'meshes': len(report), 'closedComponents': sum(
    r['closedComponents'] for r in report), 'triangles': sum(
    r['triangles'] for r in report), 'output': str(OUT)}))
