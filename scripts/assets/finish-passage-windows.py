"""Run in background Blender on the saved V4 bay. All dimensions are in metres."""
from math import hypot
from pathlib import Path
from runpy import run_path

import bpy
import numpy as np


SOURCE = Path(__file__).resolve().parents[2] / 'docs/assets/panoramic-bay'
assert Path(bpy.data.filepath).resolve() == SOURCE / 'panoramic-bay-v4.blend'
bay = bpy.data.collections['Panoramic Bay V4']
length = bpy.context.scene['module_length_m']
glass = bpy.data.materials['Blue-grey glazing V2']
rubber = bpy.data.materials['Black glazing gaskets']
amber = bpy.data.materials['Amber diffuser']
for obj in list(bay.objects):
    if obj.get('assembly') in ('OUTER_HULL', 'GLASS'):
        bpy.data.objects.remove(obj, do_unlink=True)


def part(name, assembly, vertices, faces, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    mesh.update()
    mesh.materials.append(material)
    obj = bpy.data.objects.new('V5 ' + name, mesh)
    obj['assembly'] = assembly
    bay.objects.link(obj)
    return mesh


def tint(mesh, colors):
    layer = mesh.color_attributes.new(name='Glazing', type='FLOAT_COLOR', domain='POINT')
    for item, color in zip(layer.data, colors, strict=True):
        item.color = color
    mesh.color_attributes.active_color = layer


# Retain the roof's two faces and original transmission. Each lateral pane
# uses just one double-sided surface, extending into the rubber gaskets.
for obj in bay.objects:
    if obj.get('assembly') == 'ROOF_GLASS':
        tint(obj.data, [(.51, .72, .79, .208)] * len(obj.data.vertices))


def pane(side, a, b):
    vertices, faces, colors = [], [], []
    columns = [-.907, -.842, -.69, .69, .842, .907]
    # Cool sill bounce and a narrow, warm reflection of the overhead strips.
    rows = [(0, 1), (.068, .88), (.092, .44), (.155, .27), (.61, .16),
            (.8, .31), (.876, .45), (.893, .94), (.92, .46), (1, 1)]
    for t, opacity in rows:
        x, y = (start + t*(end-start) for start, end in zip(a, b))
        for z in columns:
            edge = max(0, (abs(z)-.69)/.217)
            vertices.append((side*x, y, z))
            warm = t == .893 and a[1] >= .85 and abs(z) < .70
            colors.append((1, .74, .41, opacity) if warm else
                          (.24+.33*edge, .63+.19*edge, 1, max(edge, opacity)))
            i = len(vertices)-1
            if t and z != columns[0]:
                j = i-len(columns)
                faces.append((j-1, j, i, i-1)[::side])
    mesh = part('Laminated pane', 'GLASS', vertices, faces, glass)
    tint(mesh, colors)


# Eight surface finishes share a single baked sRGB atlas. Render the long
# seams and bolts here rather than building tiny geometry per fastener.
def skin_atlas():
    w, h = 192, 256
    pixels = np.ones((2*h, 4*w, 4), np.float32)
    y, x = np.mgrid[:h, :w].astype(np.float32)
    rng = np.random.default_rng(51)
    for tile in range(8):
        frame = tile >= 5
        grain = rng.standard_normal(x.shape)
        light = 86 + y*.21 + 20*np.cos(x*.022 + tile)
        if frame:
            light = 48 + 20*np.cos(x*.037) + 27*(y/h)**3
        elif tile in (1, 4):
            light *= .65
        rgb = light[:,:,None] * ([.94, .96, 1] if frame else [.8, .94, 1.08])
        # Panel relief, cold edge sheen and the shadow within each joint.
        dx, dy = abs(x-95.5), abs(y-127.5)
        d = np.minimum.reduce([96-dx, 128-dy, (209-dx-dy)*.707])
        rgb[d < 11] *= .64
        rgb[(d >= 7) & (d < 9)] += [55, 71, 88]
        rgb[d < 6] = [14, 21, 29]
        if frame:
            # A long recess, two bearing pads, and fine polished edge strips.
            rgb[abs(dx-71) < 4] += [65, 73, 82]
            rgb[(dx < 39) & (dy < 93)] *= .36
            rgb[(dx < 32) & (dy < 88)] *= 1.96
            rgb[(dx < 24) & (abs(y-52) < 10) & (y % 5 < 2)] *= .23
            if tile == 6:
                rgb[(abs(y-62) < 12) & (dx < 61)] = [205, 138, 53]
            if tile == 7:
                rgb[(dx < 48) & (dy < 79)] = [15, 24, 33]
                rgb[(dx < 31) & (dy < 58)] = [81, 97, 109]
        else:
            joint = abs(y-185-np.clip(x-92, 0, 34)*.74)
            rgb[joint < 3] *= 1.45
            rgb[joint < 1.6] *= .16
            rgb[(x < 51) & (y > 25) & (y < 170) & (abs(x-34) < 1.4)] *= .28
            if tile in (1, 4):
                slot = np.maximum(dx-63, abs(y-106)-67)
                rgb[slot < 4] *= 1.45
                rgb[slot < 2] = [9, 15, 22]
                fins = (slot < -6) & (abs(dx-28) < 25)
                rgb[fins & (y % 13 < 6)] = [46, 62, 80]
                rgb[fins & (y % 13 < 2)] = [119, 140, 158]
            else:
                latch = np.maximum(abs(x-135)-22, abs(y-49)-12)
                rgb[latch < 2] *= 1.36
                rgb[latch < 0] = [18, 24, 30]
                rgb[latch < -6] = [85, 99, 109]
                rgb[(abs(y-164) < 4) & (abs(x-69) < 19) & (x % 6 < 4)] *= .35
            if tile in (0, 4):
                rgb[(abs(y-215) < 7) & (abs(x-60) < 28)
                    & ((x+y*.54) % 14 < 8)] = [220, 153, 64]
        r = np.hypot(dx-(0 if frame else 74), (dy-105)*(3 if frame else 1))
        radius = 12 if frame else 5
        rgb[r < radius+1.5] *= 1.56
        rgb[r < radius] = [13, 19, 27]
        rgb[r < radius*.57] = [97, 107, 114]
        if frame:
            # Preserve crisp cross-sections on the narrow post inlays.
            rgb *= .82
            rgb[(dy < 89) & (dy > 87)] += [39, 43, 48]
        rgb += (grain*3.7 + rng.normal(0, 1.3, (h, 1)))[:,:,None]
        v, u = divmod(tile, 4)
        pixels[v*h:(v+1)*h, u*w:(u+1)*w, :3] = np.clip(rgb/255, 0, 1)
    image = bpy.data.images.new('Passage / Orbital cladding', 4*w, 2*h, alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


skin = bpy.data.materials.new('Passage / Orbital cladding')
skin.use_nodes = True
skin.use_backface_culling = True
texture = skin.node_tree.nodes.new('ShaderNodeTexImage')
texture.image = skin_atlas()
texture.location = (-380, 150)
output = skin.node_tree.nodes.get('Material Output')
skin.node_tree.links.new(texture.outputs['Color'], output.inputs['Surface'])


def panel(side, name, a, b, z, width, tile, lift, cut=.035, assembly='OUTER_HULL'):
    # Local U follows the corridor, V follows the hull profile. Both sides
    # face the observer. The shoulders of the extrusions sample the dark gutter.
    dx, dy = b[0]-a[0], b[1]-a[1]
    height = hypot(dx, dy)
    dx, dy = dx/height, dy/height
    mat = skin if isinstance(tile, int) else tile
    vertices, faces, uv = [], [], []
    for inset, depth in [(0, 0), (min(lift*.42, .012), lift)]:
        w, h = width/2-inset, height/2-inset
        for u, v in [(-w+cut,-h), (w-cut,-h), (w,-h+cut), (w,h-cut),
                     (w-cut,h), (-w+cut,h), (-w,h-cut), (-w,-h+cut)]:
            s = v+height/2
            vertices.append((side*(a[0]+dx*s-dy*depth), a[1]+dy*s+dx*depth, z+u))
            if mat == skin:
                uv.append(((tile%4+.5+.48*u/w)/4, (tile//4+.5+.48*v/h)/2))
    for i in range(8):
        j = (i+1)%8
        faces.append((i, j, j+8, i+8)[::side])
    faces.append(tuple(range(8, 16))[::side])
    mesh = part(name, assembly, vertices, faces, mat)
    if mat == skin:
        layer = mesh.uv_layers.new(name='Cladding')
        for loop in mesh.loops:
            layer.data[loop.index].uv = (uv[loop.vertex_index] if loop.index >= 32
                                           else ((tile%4+.5)/4, (tile//4+.009)/2))


def reveal(side):
    # A recessed, clipped-corner opening bridges the square structural rails.
    # The narrow bevel picks up the same edge light as the hull fasteners.
    vertices, faces = [], []
    for x, w, h, cut in [(1.991, .89, .737, .004), (1.986, .855, .692, .102),
                         (2.009, .846, .683, .099), (2.054, .846, .683, .099)]:
        for u, v in [(-w+cut,-h), (w-cut,-h), (w,-h+cut), (w,h-cut),
                     (w-cut,h), (-w+cut,h), (-w,h-cut), (-w,-h+cut)]:
            vertices.append((side*x, 1.625+v, u))
    for base in (0, 8, 16):
        for i in range(8):
            j = (i+1)%8
            faces.append(tuple(base+k for k in (i, j, j+8, i+8))[::side])
    mesh = part('Pressure frame', 'FRAME', vertices, faces, skin)
    uv = mesh.uv_layers.new(name='Cladding')
    for loop in mesh.loops:
        ring = loop.vertex_index//8
        u = (.11, .28, .42, .1)[ring]
        v = (.22, .53, .39, .11)[ring]
        uv.data[loop.index].uv = ((1+u)/4, (1+v)/2)


for side in (-1, 1):
    reveal(side)
    profile = [(1.65, .10), (2.05, .85), (2.05, 2.40), (1.65, 3.20)]
    for a, b in zip(profile, profile[1:]):
        pane(side, a, b)
    # Continuous recessed trays behind the angled lites and the outer wing.
    panel(side, 'Skirt bed', (1.84, -.03), (2.22, .662), 0, length, rubber, .008, .005)
    panel(side, 'Wing bed', (2.18, .71), (5.1, .21), 0, length, rubber, .01, .005)
    for i, tile in enumerate((0, 1, 2)):
        panel(side, 'Skirt cassette', (1.84, .005), (2.195, .618),
              (i-1)*length/3, length/3-.013, tile, .045 if i == 1 else .064)
    for end in (-1, 1):
        z = end*length/4
        panel(side, 'Wing root', (2.19, .74), (3.36, .57), z, length/2-.012,
              3 if end < 0 else 0, .071)
        panel(side, 'Wing armour', (3.37, .57), (5.08, .253), z, length/2-.016,
              2 if end < 0 else 3, .054)
        panel(side, 'Position lamp seat', (3.48, .582), (3.73, .541),
              z, .215, rubber, .061, .027)
        panel(side, 'Position lamp', (3.489, .638), (3.624, .617),
              z, .096, amber, .027, .013)
        post = end*.9437
        panel(side, 'Mullion inlay', (1.941, .973), (1.941, 1.863),
              post, .104, 5, .014, .012, 'FRAME')
        panel(side, 'Lower strut', (1.538, .164), (1.858, .776),
              post, .108, 6, .021, .012, 'FRAME')
        for level in (.865, 2.375):
            panel(side, 'Lock shoe', (1.85, level-.051), (1.85, level+.051),
                  post, .076, 7, .011, .013, 'FRAME')
    panel(side, 'Heat exchanger', (3.02, .65), (4.24, .424),
          0, .575, 4, .13, .078)

bay.name = 'Panoramic Bay V5'
bpy.context.scene['integration'] = 'V5 / laminated sidelights, mullions and wing armour'
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / 'panoramic-bay-v5.blend'))

export = run_path(str(Path(__file__).with_name('export-panoramic-module.py')))
export['export_module'](bay, 'V5')
