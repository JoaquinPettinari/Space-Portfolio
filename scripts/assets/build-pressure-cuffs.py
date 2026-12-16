"""Build a pressure garment over the existing forearm, keeping the shared rig."""
from pathlib import Path
from math import sin, cos, tau, atan2
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2] / 'docs/assets/astronaut-hands'
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'astronaut-hands-cuff-finish.blend'))
bpy.context.preferences.filepaths.save_version = 0


def tailor(p):
    # Gathered insulation expands below the locking collar.
    t = min(1, max(0, (-p.z - .029) / .025))
    angle = atan2(p.y, p.x)
    fold = sin(145*p.z + 1.3*sin(3*angle)) + .45*cos(6*angle + 19*p.z)
    gain = 1.27 + t*(.38 - .25*min(1, -p.z/.225) + .055*fold)
    p.x *= gain
    p.y *= gain + .105


def fit_stitches(sleeve, stitching):
    # Work on the smoothed rest pose. Translate each stitch as a unit to
    # preserve the cross-section of the thread instead of flattening it.
    skin = next(m for m in sleeve.modifiers if m.type == 'ARMATURE')
    skin.show_viewport = False
    tree = BVHTree.FromObject(sleeve, bpy.context.evaluated_depsgraph_get())
    skin.show_viewport = True
    bm = bmesh.new()
    bm.from_mesh(stitching.data)
    pending = {v for v in bm.verts if v.co.z < -.045}
    while pending:
        stack = [pending.pop()]
        stitch = []
        while stack:
            v = stack.pop()
            stitch.append(v)
            for edge in v.link_edges:
                other = edge.other_vert(v)
                if other in pending:
                    pending.remove(other)
                    stack.append(other)
        center = sum((v.co for v in stitch), Vector()) / len(stitch)
        point, normal, _, _ = tree.find_nearest(center)
        for v in stitch:
            v.co += point + normal*.00012 - center
    bm.to_mesh(stitching.data)
    bm.free()


def collar(obj):
    # Continuous turned profile in millimetres. Each land uses the existing
    # rubber, safety enamel or alloy slot, so no extra draw is needed.
    profile = [
        (-44, 39, 3), (-42, 52, 3), (-40, 54, 5), (-38, 54, 5),
        (-36, 54, 3), (-35, 51, 3), (-32, 51, 5), (-31, 54, 5),
        (-29, 54, 4), (-28, 54, 4), (-22, 54, 4), (-21, 54, 5),
        (-20, 54, 5), (-18, 53, 3), (-17, 51, 3), (-14, 51, 5),
        (-13, 52, 5), (-10, 52, 5), (-8, 49, 3), (-7, 44, 3),
        (-5, 43, 3), (-3, 42, 3), (-2, 35, 3), (-6, 31, 3),
    ]
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    deform = bm.verts.layers.deform.verify()
    rings = []
    segments = 16
    for z, radius, _ in profile:
        ring = []
        for j in range(segments):
            a = tau*j/segments
            vertex = bm.verts.new((radius*cos(a)/1000, .90*radius*sin(a)/1000, z/1000))
            vertex[deform][obj.vertex_groups['forearm'].index] = 1
            ring.append(vertex)
        rings.append(ring)
    for i, a in enumerate(rings):
        b = rings[(i+1) % len(rings)]
        for j in range(segments):
            face = bm.faces.new((a[j-1], a[j], b[j], b[j-1]))
            face.material_index = profile[i][2]
            face.smooth = True
    bm.to_mesh(obj.data)
    bm.free()


for side in ['L', 'R']:
    sleeve = bpy.data.objects['HAND_SLEEVE.' + side]
    for obj in bpy.data.collections['HAND / ' + ('Left' if side == 'L' else 'Right')].objects:
        if obj.type != 'MESH':
            continue
        for v in obj.data.vertices:
            p = v.co
            if obj == sleeve or obj.name.startswith('Sleeve orange identification'):
                tailor(p)
            elif obj.name.startswith('HAND_STITCHING') and p.z < -.035:
                tailor(p)
            elif obj.name.startswith('Wrist flexible liner'):
                p.x *= 1.44
                p.y *= 1.65
            elif obj.name.startswith(('Wrist instrument', 'Wrist status')):
                p.x *= 1.25
                p.y -= .017
            elif obj.name.startswith('HAND_SURFACE') and p.z < .035:
                blend = min(1, (.035-p.z)/.038)
                p.x *= 1 + .19*blend
                p.y *= 1 + .27*blend
        obj.data.update()
    fit_stitches(sleeve, bpy.data.objects['HAND_STITCHING.' + side])
    collar(sleeve)

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'astronaut-hands-pressure.blend'))
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'hand-gestures-cuff-finish.blend'))
library = next(lib for lib in bpy.data.libraries if 'astronaut-hands' in lib.filepath)
library.filepath = '//astronaut-hands-pressure.blend'
library.reload()
bpy.context.window.scene = bpy.data.scenes['02 Credential present']
bpy.context.scene.frame_set(59)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'hand-gestures-pressure.blend'))
