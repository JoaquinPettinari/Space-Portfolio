"""Blender 5.3, background. Bake the furniture against the actual runtime solids."""
from pathlib import Path
from math import pi, cos, sin, sqrt, exp
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/assets/furniture'
CACHE = ROOT / 'node_modules/.cache'
for folder in (OUT, CACHE):
    folder.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
for name in ('galley', 'transition-relay-ready'):
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'public/models'/f'cruz-del-sur-{name}.glb'))

# Coordinates in metres, with the same axes as the game.
def blender(x, y, z):
    return Vector((x, -z, y))


# ShipRadio is interactive in the app. Only the casing and feet occlude light.
for x, y, width, height, depth in [(3.45, 1.24, .56, .28, .175),
                                   (3.254, 1.086, .077, .0245, .112),
                                   (3.646, 1.086, .077, .0245, .112)]:
    bpy.ops.mesh.primitive_cube_add(size=1, location=blender(x, y, 1.28))
    obj = bpy.context.object
    obj.name = 'Radio / bake only'
    obj.dimensions = (width, depth, height)
bpy.context.view_layer.update()
points, triangles = [], []
for obj in bpy.context.scene.objects:
    if obj.type != 'MESH':
        continue
    base = len(points)
    matrix = obj.matrix_world
    points.extend(matrix @ v.co for v in obj.data.vertices)
    triangles.extend(tuple(base+i for i in t.vertices) for t in obj.data.loop_triangles)
tree = BVHTree.FromPolygons(points, triangles, all_triangles=True)
del points, triangles

# Flat inserts follow the straight parts of the cabinet panels. Their rolled
# edges, handles, small objects and metallic fittings retain their PBR response.
panels = []
def panel(kind, origin, u, v, face=1):
    a, b = blender(*u), blender(*v)
    normal = a.cross(b).normalized()*face
    panels.append((kind, blender(*origin)+normal*.00065, a, b, normal, face))


def top(kind, x, y, z, width, depth):
    panel(kind, (x,y,z), (width,0,0), (0,0,depth), -1)


top('worktop', 2.038,1.0725,1.128,2.724,.664)
top('worktop', 4.138,1.0725,.448,.584,.664)
# The narrow worktop fascia carries the reflected strip along the L return.
panel('fascia', (2.038,1.0255,1.11), (2.084,0,0),(0,.029,0), -1)
panel('fascia', (4.12,1.0255,.448), (0,0,.664),(0,.029,0))
for y in (2.0425, 2.6825):
    top('shelf', 2.17,y,1.425,2.46,.37)
for x in (2.45,3.35,4.25):
    panel('wall', (x-.423,1.073,1.7975), (.846,0,0),(0,2.095,0), -1)
for x in (2.39,3.06,3.73,4.40):
    panel('door', (x-.31,.19,1.1425), (.62,0,0),(0,.76,0), -1)
panel('door', (4.1225,.188,.508), (0,0,.604),(0,.764,0))
for side in (-1,1):
    for z in (2.96,4.24):
        panel('niche', (side*1.88,.81,z-.47), (0,0,.94),(0,1.66,0), side)
        for y in (1.0525,1.8025):
            top('ledge', 1.589 if side>0 else -1.871,y,z-.471,.282,.942)
        top('base',1.512 if side>0 else -1.88,.81,z-.47,.368,.94)

# Stratified cosine-weighted hemisphere. Only offline rays hit the BVH.
samples = 28
rays = []
for i in range(samples):
    r = sqrt((i+.5)/samples)
    theta = i*pi*(3-sqrt(5))
    rays.append((r*cos(theta), r*sin(theta), sqrt(1-r*r)))


def occlusion(o, a, b, n, w, h):
    # Oversample contacts, then bilinearly reconstruct the low-frequency falloff.
    rows, cols = max(3,h//2), max(3,w//2)
    values = np.zeros((rows,cols),np.float32)
    directions = [a.normalized()*x+b.normalized()*y+n*z for x,y,z in rays]
    cast = tree.ray_cast
    for j in range(rows):
        start = o+b*(j/(rows-1))
        for i in range(cols):
            p = start+a*(i/(cols-1))
            total = 0
            for d in directions:
                dist = cast(p,d,.46)[3]
                if dist is not None:
                    total += .55*exp(-dist/.085)+.45*exp(-dist/.29)
            values[j,i] = total/samples
    # Filter sampling noise without wrapping the opposite edges of the panel.
    p = np.pad(values, 1, mode='edge')
    values = (4*values+p[1:-1,:-2]+p[1:-1,2:]+p[:-2,1:-1]+p[2:,1:-1])/8
    sy,sx = np.mgrid[0:rows-1:complex(h),0:cols-1:complex(w)]
    iy,ix = np.minimum(sy.astype(int),rows-2),np.minimum(sx.astype(int),cols-2)
    u,v = sx-ix,sy-iy
    return ((1-v)*((1-u)*values[iy,ix]+u*values[iy,ix+1])
            +v*((1-u)*values[iy+1,ix]+u*values[iy+1,ix+1]))


def glow(d, radius):
    return np.exp(-(d/radius)**2)


rng = np.random.default_rng(2807)
def shade(kind, o, a, b, n, w, h):
    v,u = np.mgrid[0:1:complex(h),0:1:complex(w)]
    x,y,z = [o[i]+u*a[i]+v*b[i] for i in (0,2,1)]
    z = -z
    edge = np.minimum(np.minimum(u,1-u)*a.length,np.minimum(v,1-v)*b.length)
    if kind == 'fascia':
        line = .04+.68*glow(v-.59,.115)+.11*glow(v-.6,.26)
        return line[:,:,None]*[1,.684,.36]
    ao = occlusion(o,a,b,n,w,h)
    # Indirect warm bands are integrated in panel space, with a cool return
    # from the panoramic windows. All radiance below is linear.
    warm = np.zeros_like(u)
    cool = np.zeros_like(u)
    base = [.022,.024,.029]
    if kind == 'niche':
        # Two individual recessed bays, with light falling away from each strip.
        for source in (1.73,2.445):
            dy = source-y
            spread = glow((u-.5)*.94,.34)
            warm += (dy>=0)*spread*(.82*np.exp(-abs(dy)/.122)+.066*glow(dy,.47))
        warm += .034*glow(v-.27,.4)
        cool += .03*glow(u-.85,.21)
    elif kind == 'wall':
        base = [.009,.014,.020]
        for source in (1.98,2.62):
            dy = source-y
            spread = glow(x-3.46,1.12)
            warm += (dy>=0)*spread*(.34*np.exp(-abs(dy)/.16)+.021*glow(dy,.62))
        cool += .032*glow(x-4.32,.74)*glow(y-2.45,1.5)
        # Continuous brass reveal rises on the last panel, below the shelf.
        reveal = 1.723 + .065*np.clip((x-3.98)/.13,0,1)
        warm += .23*glow(y-reveal,.004)
    elif kind == 'worktop':
        base = [.028,.039,.052]
        warm += (.14*glow(z-1.48,.21)+.026)*(.25+.75*glow(x-3.33,1.15))
        cool += .055*glow(x-4.29,.55)+.021*glow(x-2.16,.36)
        warm += .12*glow(z-1.135,.021)
    elif kind == 'door':
        base = [.009,.012,.016]
        warm += .042*glow(v-.97,.2)*glow(u-.5,.67)
        cool += .009*glow(u-.78,.32)
        # Recessed detailing on the access doors, aligned with the existing pulls.
        warm += .021*glow(edge-.022,.0038)
        if o.x>3.3 and n.y>.9:
            for line in range(4):
                cut = glow(v-.135-line*.033,.009)*(abs(u-.5)<.28)
                warm *= 1-cut
                ao += .7*cut
    else:
        base = [.044,.047,.052]
        warm += (.14 if kind!='base' else .04)*glow(v-.49,.57)
        cool += .042*glow(u-.45,.5)
    rgb = base+warm[:,:,None]*[1,.49,.19]+cool[:,:,None]*[.35,.68,1]
    rgb *= np.exp(-3.45*ao[:,:,None])
    # Anisotropic brushed grain and a narrow edge catchlight.
    grain = rng.standard_normal((h,w))
    brush = sum(np.roll(grain,k,axis=1) for k in range(7))/sqrt(7)
    rgb *= (1+.015*grain+.015*brush)[:,:,None]
    rgb += (.011*glow(edge-.008,.004)*np.exp(-5*ao))[:,:,None]*[1,.79,.57]
    return np.clip(rgb,0,1)

# Padded rows, with long edges horizontal to conserve space.
SIZE, PAD = 1024, 5
atlas = np.zeros((SIZE,SIZE,4),np.float32)
atlas[:,:,3] = 1
verts, faces, uv = [], [], []
left = bottom = row_height = 0
for kind,o,a,b,n,face in sorted(panels,key=lambda p:-min(p[2].length,p[3].length)):
    w,h = round(160*a.length), max(12,round(160*b.length))
    width,height = max(w,h), min(w,h)
    if left+width+2*PAD>SIZE:
        bottom += row_height
        left = row_height = 0
    assert bottom+height+2*PAD<=SIZE, (kind,bottom,height)
    rgb = shade(kind,o,a,b,n,w,h)
    if h>w:
        rgb = rgb.transpose(1,0,2)
    atlas[bottom:bottom+height+2*PAD,left:left+width+2*PAD,:3] = np.pad(
        rgb,((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
    i = len(verts)
    for s,t in ((0,0),(1,0),(1,1),(0,1)):
        verts.append(o+a*s+b*t)
        if h>w:
            s,t = t,s
        uv.append(((left+PAD+.5+s*(width-1))/SIZE,(bottom+PAD+.5+t*(height-1))/SIZE))
    faces.append((i,i+1,i+2,i+3) if face>0 else (i+3,i+2,i+1,i))
    left += width+2*PAD
    row_height = max(row_height,height+2*PAD)
    print(kind, left, bottom+row_height, flush=True)

img = bpy.data.images.new('Furniture / contact and bounce',SIZE,SIZE,alpha=False)
c = atlas[:,:,:3]
c[:] = np.where(c<=.0031308,12.92*c,1.055*c**(1/2.4)-.055)
img.pixels.foreach_set(atlas.ravel())
img.filepath_raw = str(CACHE/'furniture.png')
img.file_format = 'PNG'
img.save()
img.pack()
mat = bpy.data.materials.new('Furniture / Baked graphite')
mat.use_nodes = True
mat.use_backface_culling = True
nodes = mat.node_tree.nodes
shader = next(node for node in nodes if node.type=='BSDF_PRINCIPLED')
shader.inputs['Base Color'].default_value = (0,0,0,1)
shader.inputs['Roughness'].default_value = 1
shader.inputs['Emission Strength'].default_value = 1
tex = nodes.new('ShaderNodeTexImage')
tex.image = img
tex.location = (-430,-220)
mat.node_tree.links.new(tex.outputs['Color'],shader.inputs['Emission Color'])
mesh = bpy.data.meshes.new('Furniture / inlaid panels')
mesh.from_pydata(verts,[],faces)
mesh.materials.append(mat)
channel = mesh.uv_layers.new(name='Baked')
for loop in mesh.loops:
    channel.data[loop.index].uv = uv[loop.vertex_index]
finish = bpy.data.objects.new(mesh.name,mesh)
bpy.context.scene.collection.objects.link(finish)

# Inspection cameras and the radio occluders belong only to the authoring file.
def inspection(name, position, target):
    camera = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    bpy.context.scene.collection.objects.link(camera)
    camera.location = blender(*position)
    direction = blender(*target)-camera.location
    camera.rotation_euler = direction.to_track_quat('-Z','Y').to_euler()
    camera.data.lens = 17
    return camera


inspection('Photos and books', (0,1.7,4.06), (1.72,1.54,3.6))
inspection('Plants and medals', (0,1.7,4.06), (-1.72,1.54,3.6))
bpy.context.scene.camera = inspection('Galley', (2.41,1.7,-.44), (3.48,1.41,1.51))
for obj in bpy.context.scene.objects:
    if obj.name.startswith('Radio / bake only'):
        obj.hide_render = True
        obj.hide_set(True)
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        view = area.spaces.active
        view.overlay.show_overlays = False
        view.shading.type = 'MATERIAL'
        view.region_3d.view_perspective = 'CAMERA'
bpy.ops.object.select_all(action='DESELECT')
finish.select_set(True)
bpy.context.view_layer.objects.active = finish
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'furniture.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(CACHE/'furniture.glb'),export_format='GLB',
                          use_selection=True,export_animations=False,
                          export_cameras=False,export_lights=False)
