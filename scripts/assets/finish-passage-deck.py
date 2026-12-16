"""Run in background Blender with docs/assets/panoramic-bay/panoramic-bay-v3.blend."""
from pathlib import Path
from runpy import run_path

import bpy
import numpy as np


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'docs/assets/panoramic-bay'
assert Path(bpy.data.filepath).resolve() == SOURCE / 'panoramic-bay-v3.blend'
bay = bpy.data.collections['Panoramic Bay V3']
length = bpy.context.scene['module_length_m']
pitch = length / 2
for obj in list(bay.objects):
    if obj.get('assembly') == 'FLOOR' and 'structural tray' not in obj.name:
        bpy.data.objects.remove(obj, do_unlink=True)

# One small planar light map for both halves of the module. The moving
# specular highlight comes from the shared room environment in Three.
def brushed_light():
    w, h = 768, 512
    row, col = np.mgrid[:h, :w].astype(np.float32)
    x = np.abs(((col + .5) / w - .5) * 3.2)
    z = (.5 - (row + .5) / h) * length
    t = np.abs(z) - pitch / 2
    rng = np.random.default_rng(714)
    grain = rng.standard_normal((h, w)).astype(np.float32)
    brush = np.cumsum(grain, axis=1)
    brush = (brush - np.roll(brush, 10, axis=1)) / np.sqrt(10)
    # Broad ceiling reflections, cyan guide spill and small warm end pools.
    cool = .034 + .092*np.exp(-(x/.33)**2) + .026*np.exp(-((x-.54)/.12)**2)
    cool *= .86 + .14*np.cos(z*5.4)
    blue = .18*np.exp(-abs(x-1.497)/.074) * np.exp(-(t/.355)**6)
    warm = .22*np.exp(-((x-1.49)/.131)**2 - ((abs(z)-.892)/.098)**2)
    rgb = (cool[:,:,None]*[.53, .72, 1] + blue[:,:,None]*[.035, .88, 1]
           + warm[:,:,None]*[1, .42, .11])
    rgb *= np.clip(1 + .09*grain + .135*brush, .42, 1.6)[:,:,None]
    # The inserts alternate between a solid hatch and an open mesh.
    opening = ((abs(x-1.057) < .268) & (abs(t) < .39)) | (
        (z < 0) & (x < .493) & (abs(t) < .384))
    rgb[opening] *= .24
    seam = np.minimum.reduce([abs(x-.615), abs(x-1.406), pitch/2-abs(t)])
    rgb[seam < .016] *= .29
    rgb[(seam >= .016) & (seam < .022)] *= 1.7
    # Tapered safety strokes, scuffed back to the same metal as the plate.
    stripes = ((abs(x-.669) < .036) & (abs(t) < .247)
               & ((t + .72*x) % .092 < .045) & (grain > -1.25))
    rgb[stripes] = [.27, .119, .025]
    for axis in (.543, .676, 1.365):
        r = np.hypot(x-axis, abs(t)-.432)
        rgb[r < .023] *= .085
        rgb[r < .014] = [.089, .10, .11]
        rgb[(r < .012) & (abs(x-axis) < .004)] *= .08
    latch = np.maximum(abs(x-.568)-.029, abs(t)-.074)
    rgb[latch < 0] *= .1
    rgb[latch < -.009] = [.082, .095, .105]
    rgb[latch < -.017] *= .19
    pixels = np.ones((h, w, 4), np.float32)
    pixels[:,:,:3] = np.where(rgb < .0031308, 12.92*rgb, 1.055*rgb**(1/2.4)-.055)
    image = bpy.data.images.new('Passage / guide bounce and brushed wear', w, h, alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


deck = bpy.data.materials.new('Passage / Satin deck')
deck.use_nodes = True
deck.use_backface_culling = True
shader = deck.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = (.078, .103, .132, 1)
shader.inputs['Metallic'].default_value = .72
shader.inputs['Roughness'].default_value = .32
shader.inputs['Emission Strength'].default_value = 1
texture = deck.node_tree.nodes.new('ShaderNodeTexImage')
texture.image = brushed_light()
texture.location = (-460, -270)
deck.node_tree.links.new(texture.outputs['Color'], shader.inputs['Emission Color'])
rubber = bpy.data.materials['Black glazing gaskets']
metal = bpy.data.materials['Machined edge steel']
amber = bpy.data.materials['Amber diffuser']
cyan = bpy.data.materials['Cyan floor guidance']
guide = cyan.node_tree.nodes.get('Principled BSDF')
guide.inputs['Base Color'].default_value = (.01, .26, .36, 1)
guide.inputs['Emission Color'].default_value = (.008, .81, 1, 1)
guide.inputs['Emission Strength'].default_value = 1.72


def part(name, vertices, faces, material):
    # Coordinates in application metres, with the walking surface at Y=0.
    data = bpy.data.meshes.new(name)
    data.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    data.update()
    data.materials.append(material)
    if material == deck:
        uv = data.uv_layers.new(name='Deck')
        for loop in data.loops:
            x, y, _ = data.vertices[loop.vertex_index].co
            uv.data[loop.index].uv = (.5 + x/3.2, .5 + y/length)
    obj = bpy.data.objects.new('V4 ' + name, data)
    bay.objects.link(obj)
    obj['assembly'] = 'FLOOR'


def plate(name, x, z, width, depth, top, material, opening=None, bevel=.006):
    # Concentric loops form a bevel and a genuine cutout over a recessed tray.
    def ring(w, d, y, cut):
        a, b = w/2, d/2
        return [(x+u, y, z+v) for u, v in
                [(-a+cut, b), (a-cut, b), (a, b-cut), (a, -b+cut),
                 (a-cut, -b), (-a+cut, -b), (-a, -b+cut), (-a, b-cut)]]

    cut = min(.032, width/5, depth/5)
    vertices = ring(width, depth, -.034, cut) + ring(width, depth, top-bevel, cut)
    vertices += ring(width-2*bevel, depth-2*bevel, top, cut*.8)
    if opening:
        w, d = opening
        vertices += ring(w+.012, d+.012, top, .024) + ring(w, d, top-.006, .02)
        vertices += ring(w, d, -.029, .02)
    faces = []
    for offset in range(0, len(vertices)-8, 8):
        for i in range(8):
            a, b = offset+i, offset+(i+1)%8
            faces.append((a, b, b+8, a+8))
    if not opening:
        faces.append(tuple(range(16, 24)))
    part(name, vertices, faces, material)


def grate(name, x, z, width, depth, columns, rows):
    # Form folded steel bars, dropping hidden bottoms and ends inside the rim.
    vertices, faces = [], []
    for cross, count in ((False, columns), (True, rows)):
        span, run = (depth, width) if cross else (width, depth)
        for i in range(count):
            center = span*((i+.5)/count-.5)
            h = -.010 if cross else -.002
            half = span/count * (.158 if cross else .23)
            offset = len(vertices)
            for v in (run/2+.003, -run/2-.003):
                for u, y in [(-half-.003, -.023), (-half, h), (half, h), (half+.003, -.023)]:
                    dx, dz = (v, -center-u) if cross else (center+u, v)
                    vertices.append((x+dx, y, z+dz))
            for j in range(offset, offset+3):
                faces.append((j, j+1, j+5, j+4))
    part(name, vertices, faces, deck)


def strip(name, x, z, width, depth, y, material):
    # These inserts sit flush in their housings. Only the top is exposed.
    part(name, [(x+u*width/2, y, z+v*depth/2) for u,v in
                [(-1,1), (1,1), (1,-1), (-1,-1)]], [(0,1,2,3)], material)


for end in (-1, 1):
    z = end*pitch/2
    center = (.974, .758) if end < 0 else None
    plate('Center hatch', 0, z, 1.217, pitch-.021, 0, deck, center)
    if center:
        grate('Center return', 0, z, *center, 28, 16)
    for side in (-1, 1):
        x = side*1.057
        plate('Side cassette', x, z, .679, pitch-.021, 0, deck, (.524, .768))
        grate('Side grate', x, z, .524, .768, 13, 19)
        plate('Warning rail', side*.669, z, .095, pitch-.021, 0, deck)
        plate('Guide channel', side*1.496, z, .178, pitch-.021, .004, deck)
        strip('Lens seat', side*1.496, z, .082, .704, .005, rubber)
        strip('Guide reflector', side*1.496, z, .06, .659, .006, metal)
        strip('Cyan path', side*1.496, z, .04, .604, .007, cyan)
        strip('End marker', side*1.496, end*.917, .04, .107, .006, amber)

# Use the tray itself as the dark liner rather than shading a second full floor.
tray = next(obj for obj in bay.objects if 'structural tray' in obj.name)
tray.data.materials[0] = rubber
for vertex in tray.data.vertices:
    if vertex.co.z > 0:
        vertex.co.z += .009
# One stepped lip per module covers rounding between adjacent GLB transforms.
strip('Tray seam', 0, pitch-.005, 3.19, .032, -.029, rubber)
strip('Leading seat', 0, -pitch+.008, 3.19, .022, -.030, rubber)
bay.name = 'Panoramic Bay V4'
bpy.context.scene['integration'] = 'V4 / satin hatches, open grilles and recessed light guides'
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / 'panoramic-bay-v4.blend'))

export = run_path(str(Path(__file__).with_name('export-panoramic-module.py')))
export['export_module'](bay, 'V4')
