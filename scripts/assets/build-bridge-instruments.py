"""Build a single baked console finish against the shipped bridge in Blender 5.3."""
from pathlib import Path
from math import cos, sin, pi
import json

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/assets/bridge-instruments'
OUT.mkdir(parents=True, exist_ok=True)
MODELS = ROOT / 'public/models'
layout = json.loads((ROOT / 'docs/assets/bridge/layout.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.ops.import_scene.gltf(filepath=str(MODELS / 'cruz-del-sur-clean-bridge-relay-ready.glb'))
scene = bpy.context.scene
collection = bpy.data.collections.new('CDS / Flight instruments')
scene.collection.children.link(collection)

# Authored in sRGB, bottom to top like Blender's image buffer. Each tile
# carries its own shading so the instrument lights need no extra passes.
S = 256
atlas = np.ones((3*S, 4*S, 4), np.float32)
y, x = np.mgrid[:S, :S].astype(np.float32)
u, v = x-127.5, y-127.5
rng = np.random.default_rng(1807)


def paint(index, rgb):
    row, col = divmod(index, 4)
    atlas[row*S:(row+1)*S, col*S:col*S+rgb.shape[1], :3] = np.clip(rgb/255, 0, 1)


def alloy(level):
    grain = rng.normal(0, 3.1, x.shape) + rng.normal(0, 1.8, (S, 1))
    return (level+grain)[:,:,None] * [.88, .97, 1.06]


def fasteners(rgb):
    r = np.hypot(abs(u)-106, abs(v)-106)
    rgb[r < 7] *= 1.65
    rgb[r < 5.5] = [7, 11, 14]
    rgb[r < 3.2] = [90, 100, 111]
    rgb[(r < 3) & (abs(abs(v)-106) < 1)] *= .23


def rim(rgb):
    edge = np.maximum(abs(u), abs(v))
    rgb[edge > 116] *= 1.4
    rgb[edge > 118] *= .3
    rgb[edge > 121] *= 1.8
    rgb[edge > 123] = [9, 12, 17]


# No duplicated game state on these passive displays. The orbital plot,
# spectral peaks and altitude lines are fixed instrument markings.
for i in range(3):
    rgb = np.ones((*x.shape, 3))*[2, 11, 19]
    rgb += np.exp(-((u/96)**2+(v/99)**2))[:,:,None]*[0, 34, 43]
    grid = (x % 16 == 0) | (y % 16 == 0)
    rgb[grid] += [2, 17, 21]
    cyan, white, gold = [32, 207, 229], [140, 248, 250], [255, 171, 66]
    if i == 0:
        r = np.hypot(u, v*1.58)
        angle = np.arctan2(v*1.58, u)
        rgb[(r < 107) & (r % 24 < 1.9)] = [28, 135, 172]
        rgb[(abs(r-106) < 3) & (np.cos(angle*72) > .15)] = cyan
        rgb[(abs(v) < 1.1) | (abs(u) < 1.1)] = [30, 125, 145]
        rgb[abs(np.hypot(u*.69+v*.26, v*2.4-u*.6)-63) < 1.9] = cyan
        rgb[r < 10] = white
        rgb[np.hypot(u-65, v-35) < 6] = gold
    elif i == 1:
        for row in range(10):
            h = (55*np.exp(-((u+29-row*2)/39)**2)+34*np.exp(-((u-38)/16)**2)
                 + 3*np.sin(u*.19+row*.54)+3*np.sin(u*.32))
            wave = y-53-9*row-h
            rgb[(abs(u)<105) & (abs(wave)<1.3)] = [12, 123+row*11, 168+row*7]
        rgb[(abs(u)<105) & (abs(wave)<1.5)] = white
        rgb[(abs(u-37)<1.2) & (abs(v)<74)] = gold
    else:
        amp = 26 + 81*np.exp(-((u+23)/36)**2) + 43*np.exp(-((u-51)/18)**2)
        h = amp*(.96+.24*np.cos(np.floor(x/9)*2.5))
        band = (x%9<6) & (abs(u)<106) & (y>55)
        rgb[band & (y<55+h)] = cyan
        rgb[band & (abs(y-65-h)<2)] = gold
        rgb[abs(y-170-12*np.sin(u*.16)-10*np.sin(u*.06))<1.6] = white
    rgb[(abs(v-95)<2) & (abs(u)<111)] = cyan
    rgb[(abs(v-107)<4) & (x<73) & (x%12<9)] = white
    rgb[(abs(v-107)<4) & (x>200)] = gold
    rgb[(abs(v+96)<4) & (x%8<3)] = [47, 170, 184]
    rgb[(abs(v+108)<2) & (abs(u)<108)] = [26, 93, 111]
    rim(rgb)
    paint(i, rgb)

# Pressed louvres, amber light bounce and the service surround.
rgb = alloy(31+17*np.cos(u*.017)+y*.045)
slot = np.maximum(abs(u)-80, abs(v+12)-66)
rgb[slot<5] *= 1.35
rgb[slot<3] = [6, 11, 15]
fins = (slot < -4) & (abs(u)>3)
rgb[fins & (y%13<8)] = [39, 48, 59]
rgb[fins & (y%13<2)] = [108, 120, 131]
rgb[(abs(v+94)<6) & (abs(u)<39) & ((x+y)%17<9)] = [192, 125, 43]
warm = np.exp(-((y-226)/66)**2-(u/78)**2)
rgb += warm[:,:,None]*[125, 67, 21]
fasteners(rgb)
rim(rgb)
paint(3, rgb)

# A soft brushed worktop, including contact bands under the raised pods.
Y, X = np.mgrid[:S, :2*S].astype(np.float32)
U = X-255.5
tone = 43+29*np.cos(U*.009)+13*np.cos(X*.038)
tone += rng.normal(0, 3.8, X.shape)+rng.normal(0, 2, (S,1))
rgb = tone[:,:,None]*[.82, .93, 1.07]
rgb += np.exp(-((Y-165)/76)**2-(U/123)**2)[:,:,None]*[0, 26, 36]
rgb += np.exp(-((Y-14)/11)**2)[:,:,None]*[41, 26, 17]
rgb += np.exp(-((Y-231)/19)**2)[:,:,None]*[24, 38, 52]
rgb[(abs(U)>248) | (Y<6) | (Y>249)] *= .55
for axis in [52, 257, 460]:
    r = np.hypot(X-axis, Y-13)
    rgb[r<3] = [13, 19, 21]
    rgb[r<1.6] = [115, 123, 131]
# Share the same brushed grain across four bands of the light map.
# Cross sections are expressed in the local coordinates of the worktop.
def contact(a, b, half_width, half_depth):
    distance = np.hypot(np.maximum(abs(a)-half_width, 0), np.maximum(abs(b)-half_depth, 0))
    return 1-.79*np.exp(-distance/.039)


def worktop(span, pods):
    a, b = U*span/256, (127.5-Y)/251
    surface = rgb.copy()
    for cx, cz, w, d in pods:
        surface *= contact(a-cx, b-cz, w/2, d/2)[:,:,None]
    return surface.reshape(64,4,512,3).mean(axis=1)


def side_map(center):
    return worktop(1.8, [(center,-.118,.94,.508), (center-.19,.31,.43,.173),
                          (center+.267,.31,.336,.183)])


angled_map = worktop(1.5, [(0,-.08,.67,.456),(0,.304,.525,.182)] + [
    (sign*.661,z,w,d) for sign in (-1,1) for z,w,d in [(-.09,.5,.42),(.308,.365,.173)]])
# One band per equipment layout. Bare desks retain the unshadowed alloy.
paint(4, np.vstack([side_map(-.6746), angled_map, side_map(-.7604), worktop(1.86, [])]))

# Machined top plate with scale ticks, channel separators and screw seats.
rgb = alloy(48 + 16*np.cos(u*.029) + 16*y/S)
rgb[(abs(u)<96) & (abs(v)<94)] *= .58
rgb[(abs(u)<92) & (abs(v)<90)] *= 1.34
rgb[(abs(v+106)<5) & (abs(u)<73) & (x%8<3)] = [158, 167, 174]
rgb[(abs(v-105)<4) & (abs(u)<67)] = [204, 135, 57]
fasteners(rgb)
rim(rgb)
paint(6, rgb)

# Warm practical and shadow in the pressed housing.
rgb = alloy(24+12*np.cos(u*.022))
rgb += np.exp(-((v/68)**2+(u/95)**6))[:,:,None]*[117, 52, 13]
rgb[(abs(u)<91) & (abs(v)<36)] = [35, 24, 17]
rgb[(abs(u)<82) & (abs(v)<26)] = [255, 171, 65]
rgb[(abs(u)<79) & (abs(v)<18)] = [255, 247, 197]
rim(rgb)
paint(7, rgb)

for i in (8, 9):
    rgb = alloy(24+13*np.cos(u*.02)+10*(y/S))
    rgb += np.exp(-((v-116)/64)**2-(u/85)**2)[:,:,None]*[122, 61, 19]
    rgb += np.exp(-((v+118)/16)**2)[:,:,None]*[8, 15, 19]
    if i == 9:
        rgb[(abs(u)<79) & (abs(v+35)<23)] *= .28
        rgb[(abs(u)<72) & (abs(v+35)<17) & (x%10<4)] *= 3
    fasteners(rgb)
    rim(rgb)
    paint(i, rgb)

# Trim colours and backlit keycaps occupy padded swatches in the same atlas.
for i, color in enumerate([[10,15,20],[36,46,55],[93,104,111],[162,169,171],
                           [255,211,143],[81,220,233],[227,127,34],[211,238,241]]):
    rgb = np.ones((S, 64, 3))*color
    rgb *= (.82+.18*np.sin(y[:,:64]*pi/256))[:,:,None]
    atlas[512:,512+64*i:576+64*i,:3] = rgb/255

image = bpy.data.images.new('CDS / Flight deck', 4*S, 3*S, alpha=False)
image.pixels.foreach_set(atlas.ravel())
image.pack()
mat = bpy.data.materials.new('Bridge / Instrument lighting')
mat.use_nodes = True
mat.use_backface_culling = True
shader = mat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = (0, 0, 0, 1)
shader.inputs['Emission Strength'].default_value = 1
tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
tex.image = image
tex.location = (-450, -170)
mat.node_tree.links.new(tex.outputs['Color'], shader.inputs['Emission Color'])



def uv(tile, s=.5, t=.5):
    if tile >= 10:
        return ((512+(tile-10)*64+16+s*32)/1024, (512+48+t*160)/768)
    span = 2 if tile == 4 else 1
    return ((tile%4+.012+s*(span-.024))/4, (tile//4+.012+t*.976)/3)


def part(name, vertices, faces, coords):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    mesh.materials.append(mat)
    mesh.update()
    layer = mesh.uv_layers.new(name='Console')
    for loop, coord in zip(mesh.loops, coords, strict=True):
        layer.data[loop.index].uv = coord
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)


UP = Vector((0, 1, 0))


class Station:
    """Local X follows the U-shaped desk. Positive Z points into the aisle."""
    def __init__(self, x, z, yaw):
        self.origin = Vector((x, 0, z))
        self.right = Vector((cos(yaw), 0, -sin(yaw)))
        self.front = Vector((sin(yaw), 0, cos(yaw)))

    def point(self, x, y, z):
        return self.origin+self.right*x+UP*y+self.front*z

    def plate(self, name, center, width, height, tile, depth=0, cut=.01, slope=None):
        # Front-facing by default. A numerical slope follows a console top,
        # with the rear apex rising by slope metres per metre of depth.
        vertical = UP if slope is None else -self.front+UP*slope
        normal = self.right.cross(vertical).normalized()
        p = self.point(*center)
        points, faces, coords = [], [], []
        cut = min(cut, width*.21, height*.21)
        inset = min(depth*.38, cut*.63)
        for lift, bevel in ([(0, 0), (depth, inset)] if depth else [(0, 0)]):
            w, h = width*.5-bevel, height*.5-bevel
            for s, t in [(-w+cut,-h), (w-cut,-h), (w,-h+cut), (w,h-cut),
                         (w-cut,h), (-w+cut,h), (-w,h-cut), (-w,-h+cut)]:
                points.append(p+self.right*s+vertical*t+normal*lift)
        if depth:
            for i in range(8):
                j = (i+1)%8
                faces.append((i, j, j+8, i+8))
                coords.extend([uv(10), uv(10), uv(12 if i in (3,4,5) else 11),
                               uv(12 if i in (3,4,5) else 11)])
        face = tuple(range(len(points)-8, len(points)))
        faces.append(face)
        for i in face:
            delta = points[i]-p
            coords.append(uv(tile, .5+delta.dot(self.right)/(2*w),
                             .5+delta.dot(vertical)/(2*h*vertical.length_squared)))
        part(name, points, faces, coords)

    def knob(self, x, z):
        # Tapered encoder, with a polished ring and an orange index pip.
        vertices, faces, coords = [], [], []
        for y, radius in [(1.051,.054), (1.066,.051), (1.066,.039), (1.101,.037)]:
            for step in range(12):
                a = step*pi/6
                vertices.append(self.point(x+radius*cos(a), y, z-radius*sin(a)))
        for ring, color in enumerate((10, 12, 11)):
            for i in range(12):
                j = (i+1)%12
                faces.append(tuple(12*ring+k for k in (i,j,j+12,i+12)))
                shade = color if ring != 2 or i%2 else 10
                coords.extend([uv(shade)]*4)
        faces.append(tuple(range(36,48)))
        coords.extend([uv(12)]*12)
        part('Rotary encoder', vertices, faces, coords)
        self.plate('Index', (x,1.102,z-.022), .008,.022,14,slope=0)

    def keys(self, x, z, columns, rows):
        self.plate('Switch tray', (x,1.041,z), .065*columns+.04,.064*rows+.045,6,.011,slope=0)
        for i in range(columns):
            for j in range(rows):
                a, b = x+.065*(i-(columns-1)/2), z+.064*(j-(rows-1)/2)
                tile = [14, 12, 14, 17, 11, 15][(i+2*j)%6]
                self.plate('Backlit switch', (a,1.051,b), .052,.049,tile,.015,.007,0)

    def surface(self, footprint, band):
        # Inset the worktop from the actual mitres and rolled counter edges.
        vertices, coords = [], []
        for i, (x,z) in enumerate(footprint):
            delta = Vector((x,0,z-3.15))-self.origin
            a, b = delta.dot(self.right), delta.dot(self.front)
            vertices.append(self.point(a+(.021 if i in (0,3) else -.021),1.0408,b*.967))
            # Match the light map to the slanted joints without stretching it.
            span = (1.8,1.5,1.8,1.86)[band]
            u = .5+a/(2*span)
            v = (band+.5-.90*b)/4
            coords.append((u*.5, (1+v)/3))
        part('Satin worktop', vertices, [(3,2,1,0)], coords[::-1])

    def service(self, x):
        # Original access latch and grille remain proud of the inset.
        self.plate('Service surround', (x,.49,.5399), .665,.642,8,cut=.035)
        self.plate('Recessed strip', (x,.875,.524), .47,.072,7,.023)
        for side in (-1,1):
            self.plate('Door catch', (x+side*.296,.288,.541), .025,.075,12,.013)


stations = []
for i, seg in enumerate(layout['consoles']):
    desk = Station(seg['x'], seg['z']-3.15, seg['yaw'])
    stations.append(desk)
    desk.surface(seg['footprint'], {0:0, 1:1, 5:1, 6:2}.get(i, 3))
    if i in (1,5):
        # Reuse the four wedges and keys in the original bridge mesh.
        for sign in (-1,1):
            x = sign*seg['length']/4
            slope = .145/.42
            desk.plate('Auxiliary display', (x, 1.23-.166*slope+.009,-.134),
                       .403,.239,0 if sign<0 else 1,slope=slope)
            for j in range(4):
                desk.plate('Function light', (x-.15+.10*j,1.103,.085),.039,.009,
                           15 if j==0 else 14,slope=slope)
            desk.keys(x,.308,5,2)
            desk.plate('Vent housing', (sign*.861,.5,.524),.475,.71,3,.025,.031)
            desk.plate('Vent strip', (sign*.861,.774,.55),.31,.038,7)
        desk.service(.034 if i==1 else -.034)
        desk.plate('Spectrometer', (0,1.041,-.08),.67,.456,6,.024,.028,0)
        desk.plate('Spectrum glass', (0,1.066,-.08),.523,.314,2,slope=0)
        desk.plate('Encoder mount', (0,1.041,.304),.525,.182,6,.012,slope=0)
        for a in (-.165,0,.165):
            desk.knob(a,.304)
    if i in (0,6):
        # The terminals use different offsets on port and starboard.
        x = -.6746 if i==0 else -.7604
        desk.service(x)
        desk.plate('Navigation cradle', (x,1.041,-.118),.94,.508,6,.022,.036,0)
        desk.plate('Local plot', (x-.115,1.064,-.118),.53,.344,
                   1 if i==0 else 0,slope=0)
        desk.plate('Local spectrum', (x+.267,1.064,-.118),.175,.344,2,slope=0)
        desk.keys(x-.19,.31,6,2)
        desk.plate('Trim mount', (x+.267,1.041,.31),.336,.183,6,.012,slope=0)
        for a in (.196,.334):
            desk.knob(x+a,.31)
        desk.plate('Power distribution', (x-.55,.485,.524),
                   .245,.725,9,.016,.025)
    if i in (2,4):
        for sign in (-1,1):
            desk.plate('Drawer wash', (sign*.72,.905,.576), .274,.053,7,.006)

bow = stations[3]
for sign in (-1,1):
    # The two louvre assemblies and central lettering are part of the base mesh.
    bow.plate('Louvre plate', (.96*sign,.48,.543), .431,.669,8,cut=.038)
    bow.plate('Pilot panel', (.975*sign,1.138,.16), .55,.466,6,slope=.213)
    bow.plate('Toggle surround', (sign*.98,1.1437,.15),.414,.277,11,slope=.213)
    bow.plate('Flight data', (sign*1.43,1.4,-.178),.264,.199,2 if sign>0 else 0)
    bow.plate('Screen spine', (sign*1.186,1.61,-.195),.043,.405,11,.024)
    bow.plate('Index band', (sign*1.186,1.61,-.17),.009,.188,15)

# Low-profile locking plates along the rim, outside the tactical display.
for sign in (-1,1):
    table = Station(0,-2.65,0 if sign==1 else pi)
    table.plate('Recessed bridge', (0,.982,1.339),.778,.134,11,.014,.027)
    table.plate('Emitter seat', (0,.991,1.354),.472,.052,10,.006)
    table.plate('Projection guide', (0,.992,1.361),.36,.012,15)
    for side in (-1,1):
        table.plate('Corner clip', (side*.843,.98,1.338),.138,.136,6,.019,.019)
        table.plate('Edge grip', (side*.605,.937,1.341),.329,.054,9)

camera = bpy.data.objects.new('Bridge instrument view', bpy.data.cameras.new('Inspection'))
scene.collection.objects.link(camera)
camera.location = (2.16,3.54,1.71)
camera.rotation_euler = (Vector((3.65,4.825,1.04))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens = 24
scene.camera = camera
bpy.ops.object.select_all(action='DESELECT')
for obj in collection.objects:
    obj.select_set(True)
bpy.context.view_layer.objects.active = collection.objects[0]
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'bridge-instruments.blend'), compress=True)
# Merge the custom parts only in the disposable export session.
bpy.ops.object.join()
bpy.context.object.name = 'Bridge instrument finish'
bpy.ops.export_scene.gltf(filepath=str(MODELS/'cruz-del-sur-bridge-instruments.glb'),
                          use_selection=True, export_format='GLB', export_animations=False,
                          export_cameras=False, export_lights=False, export_image_format='JPEG',
                          export_image_quality=91)
