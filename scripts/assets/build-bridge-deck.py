"""Author the bridge floor against the approved bridge and ceiling in Blender."""
from pathlib import Path
from math import hypot
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/assets/bridge-deck'
CACHE = ROOT / 'node_modules/.cache'
OUT.mkdir(parents=True, exist_ok=True)
CACHE.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'docs/assets/ceiling-performance/bridge-gold.blend'))
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
deck = next(obj for obj in scene.objects if 'Graphite deck - restrained foot traffic' in obj.name)
deck.name = 'Bridge deck plates'
deck.data = deck.data.copy()
TABLE_Y = 2.65
# Shared bounds for the atlas and the planar UVs, in Blender metres.
W, H = 512, 1024
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
x = (x+.5)*5/W
y = (y+.5)*10.8/H-2
dy = abs(y-TABLE_Y)


def halo(dx, dy, rx, ry):
    return np.exp(-((dx/rx)**2 + (dy/ry)**2))


def round_rect(x, y, a, b, cut):
    return np.maximum(np.maximum(x-a, y-b), (x+y-a-b+cut)*.707107)


# The soft floor pools are static. The metal also reflects the shared room
# environment at runtime. Surface variation breaks up the long light streaks.
rng = np.random.default_rng(410)
grain = rng.normal(0, 1, (H, W)).astype(np.float32)
brushing = np.cumsum(grain, axis=1)
brushing = (brushing - np.roll(brushing, 13, axis=1)) / 3.61
mottle = np.zeros_like(x)
for scale in (9, 32, 68):
    field = rng.standard_normal((H//scale+2, W//scale+2))
    sy, sx = np.mgrid[0:H, 0:W] / scale
    a, b = sy.astype(int), sx.astype(int)
    u, v = sy-a, sx-b
    mottle += ((1-u)*((1-v)*field[a,b] + v*field[a,b+1])
               + u*((1-v)*field[a+1,b] + v*field[a+1,b+1])) / 3
edge = round_rect(x, dy, 1.17, 1.625, .315)
foot = round_rect(x, dy, .735, 1.06, .15)
warm = .31*np.exp(-abs(edge)/.098) + .10*np.exp(-abs(edge)/.31)
warm += .34*halo(x, dy-1.22, .31, .24) + .125*halo(x, dy-1.45, .17, .67)
warm += .24*halo(x-.70, dy-.55, .14, .52)
for axis in (-1.24, .38, 1.95, 3.55, 5.14, 6.62):
    warm += .235*halo(x-1.49, y-axis, .112, .38)
    warm += .17*halo(x-2.19, y-axis, .154, .46)
    warm += .061*halo(x-2.36, y-axis, .34, .54)
cool = .065*halo(x-.23, y-.15, .42, 1.18) + .085*halo(x-1.19, dy, .32, 1.21)
cool += .066*halo(x-2.73, y-2.36, .63, 3.6) + .12*halo(x, y-5.1, 1.7, .61)
tint = np.array([.015,.024,.038]) + cool[:,:,None]*[.26,.65,1]
# Broad, interrupted reflections of the central lens and the swept side
# tracks. Keep the window contribution visible between the pools.
for center, track in scene['deck_light_tracks']:
    warm += .18*halo(x, y-center, .21, .49)
    warm += .126*halo(x-track, y-center, .16, .51)
    warm += .042*halo(x-track, y-center, .51, .65)
tint += warm[:,:,None]*[1,.535,.102]
# Dark contact under the plinth and perimeter furniture.
shade = (.12+.88*np.clip((foot+.04)/.24,0,1))*(1-.77*np.clip((x-2.9)/.73,0,1))
panel_y = (y+.9) % 1.05
panel_x = np.minimum.reduce([abs(x), abs(x-1.56), abs(x-2.08), abs(x-3.40)])
seam = np.minimum(panel_x, np.minimum(panel_y, 1.05-panel_y))
shade *= .42+.58*np.clip((seam-.008)/.034,0,1)
shade *= 1 + .093*mottle + .061*brushing + .052*grain
tint *= shade[:,:,None]
# Counterbored fasteners and brushed edge wear on each removable plate.
tint += (.036*halo(seam-.028, 0, .007, 1))[:,:,None]*[.85,.88,1]
for axis in (.066, 1.494, 2.15, 3.33, 3.47):
    r = np.hypot(x-axis, np.minimum(panel_y, 1.05-panel_y)-.069)
    tint[r < .026] *= .12
    tint[r < .016] = [.076,.082,.09]
    tint[(r < .014) & (abs(x-axis)<.005)] *= .11
pixels = np.ones((H,W,4), np.float32)
pixels[:,:,:3] = np.clip(tint,0,1)
# Store a compact 8-bit sRGB image with the .blend and GLB.
image = bpy.data.images.new('Deck light and wear', W, H, alpha=False)
pixels[:,:,:3] = np.where(pixels[:,:,:3] <= .0031308, pixels[:,:,:3]*12.92,
                           1.055*pixels[:,:,:3]**(1/2.4)-.055)
image.pixels.foreach_set(pixels.ravel())
image.filepath_raw = str(CACHE / 'deck-light.png')
image.file_format = 'PNG'
image.save()
image.pack()


def finish(name, color, metal, roughness, emission):
    mat = bpy.data.materials.new('Deck / '+name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for slot, value in [('Base Color',(*color,1)),('Metallic',metal),
                        ('Roughness',roughness),('Emission Color',(*emission,1)),
                        ('Emission Strength',1.0)]:
        shader.inputs[slot].default_value = value
    return mat


steel = finish('Brushed blue steel', (.075,.103,.135), .68, .32, (1,1,1))
shader = next(n for n in steel.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
tex = steel.node_tree.nodes.new('ShaderNodeTexImage')
tex.image = image
tex.location = (-400,-250)
steel.node_tree.links.new(tex.outputs['Color'], shader.inputs['Emission Color'])
mesh = deck.data
mesh.materials.clear()
mesh.materials.append(steel)
for old in list(mesh.uv_layers):
    mesh.uv_layers.remove(old)
uv = mesh.uv_layers.new(name='Deck')
for loop in mesh.loops:
    p = deck.matrix_world @ mesh.vertices[loop.vertex_index].co
    uv.data[loop.index].uv = (abs(p.x)/5, (p.y+2)/10.8)

trim = finish('Machined sill', (.21,.22,.225), .76, .35, (.035,.038,.043))
rubber = finish('Recessed grille', (.019,.024,.032), .32, .61, (.004,.006,.009))
opal = finish('Inset amber', (.76,.35,.04), .03, .46, (1.65,.79,.102))
batches = {mat: ([], []) for mat in (trim, rubber, opal)}


def strip(mat, a, b, width, top, bottom=-.004):
    """Bevel both sides of a flush insert. Undersides stay buried."""
    points, faces = batches[mat]
    start = len(points)
    dx, dy = b[0]-a[0], b[1]-a[1]
    length = hypot(dx,dy)
    nx, ny = -dy/length, dx/length
    w = width/2
    cut = min(.003, w*.28, (top-bottom)/3)
    for x, y in (a,b):
        for u, z in [(-w,bottom),(-w,top-cut),(-w+cut,top),(w-cut,top),(w,top-cut),(w,bottom)]:
            points.append((x+u*nx,y+u*ny,z))
    for i in range(start,start+5):
        faces.append((i,i+6,i+7,i+1))
    faces.extend([tuple(range(start,start+6)),tuple(reversed(range(start+6,start+12)))])


def ring(mat, radius, width, top):
    """Mitred table surround. All three borders follow the same eight corners."""
    a, b = 1.17+radius, 1.625+radius
    points, faces = batches[mat]
    base = len(points)
    for delta in (-width/2,width/2):
        u, v = a+delta, b+delta
        c = .315 + (radius+delta)*(2-2**.5)
        for x,y in [(u-c,-v),(u,-v+c),(u,v-c),(u-c,v),
                    (-u+c,v),(-u,v-c),(-u,-v+c),(-u+c,-v)]:
            points.append((x,y+TABLE_Y,top))
    for i in range(8):
        p, q = base+i, base+(i+1)%8
        faces.append((p,p+8,q+8,q))


ring(rubber,0,.092,.002)
ring(trim,-.039,.009,.003)
ring(trim,.039,.009,.003)
ring(opal,0,.016,.004)
# The black groove and top faces never rise more than 7 mm above the plates.
for side in (-1,1):
    def lane(mat, x, a, b, width, top, bottom=-.004):
        strip(mat, (side*x,a), (side*x,b), width, top, bottom)

    for row in range(8):
        a = -1.83 + row*1.05
        b = a+1.03
        for x in (1.575, 1.945):
            lane(trim,x,a,b,.023,.004)
        # Longitudinal ribs sit between the existing sunken transverse bars.
        for x in (1.65,1.72,1.79,1.86):
            lane(trim,x,a,b,.012,-.005,-.017)
        for y in (a+.014,b-.014):
            strip(rubber,(side*1.59,y),(side*1.93,y),.025,.001,-.019)
        lane(rubber,1.505,a,b,.062,.002)
        lane(opal,1.505,a+.097,b-.097,.018,.005)
        for y in (a+.042,b-.042):
            lane(trim,1.505,y-.009,y+.009,.042,.005)
    # Countersunk service tabs on each side of the approach.
    for row in range(7):
        y = -.90 + row*1.05
        for x in (.13,1.355,2.27):
            lane(rubber,x,y-.038,y+.038,.116,.002)
            lane(trim,x,y-.024,y+.024,.097,.004)
            lane(rubber,x,y-.006,y+.006,.057,.006,.003)
    for y in (1.47,3.83):
        for j in range(3):
            a = y + j*.065
            strip(trim,(side*1.28,a),(side*1.365,a+.038),.022,.004)
    # Break the centre spine at the plinth and cap the approach at the entry.
    for a,b in ((-1.77,.965),(4.34,6.42)):
        lane(trim,.017,a,b,.025,.003)
    strip(trim,(side*.06,.165),(side*1.45,.165),.033,.004)

export = [deck]
for mat, (points, faces) in batches.items():
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata(points,[],faces)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(mat.name, mesh)
    scene.collection.objects.link(obj)
    export.append(obj)

camera = scene.camera
camera.location = (0,-1.37,1.70)
camera.rotation_euler = (Vector((0,1.35,.48))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens = 18
bpy.ops.object.select_all(action='DESELECT')
for obj in export:
    obj.select_set(True)
bpy.context.view_layer.objects.active = deck
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'bridge-deck-gold.blend'))
bpy.ops.export_scene.gltf(filepath=str(CACHE/'bridge-deck-gold.glb'), export_format='GLB',
                          use_selection=True, use_active_scene=True, export_yup=True,
                          export_animations=False, export_cameras=False, export_lights=False)
