"""Standalone relay-panel study. Does not edit the ship or export runtime assets."""
import bpy
import math
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs/assets/relay-panel'
OUT.mkdir(parents=True, exist_ok=True)
if bpy.data.is_dirty:
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'previous-session-safety.blend'), copy=True)
scene = bpy.data.scenes.new('CDS-R4 / Relay panel study')
bpy.context.window.scene = scene
scene.render.engine = 'BLENDER_EEVEE'
scene.unit_settings.system = 'METRIC'
collections = {}
for name in ['01 Housing', '02 Socket modules', '03 Patch cables', '04 Service internals', '05 Interface mockup', '06 Presentation']:
    col = bpy.data.collections.new('RELAY / ' + name)
    scene.collection.children.link(col)
    collections[name] = col

def material(name, color, metal=0, rough=.45, emission=0, grain=False):
    m = bpy.data.materials.new('RELAY / ' + name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    if emission:
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = emission
    if grain:
        noise = m.node_tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 240
        noise.inputs['Detail'].default_value = 2
        bump = m.node_tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .12
        bump.inputs['Distance'].default_value = .00035
        m.node_tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        m.node_tree.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

graphite = material('Graphite ceramic', (.035,.047,.058), .62, .39, grain=True)
edge = material('Brushed titanium', (.22,.27,.29), .85, .3, grain=True)
bronze = material('Warm anodized trim', (.23,.12,.046), .8, .36)
black = material('Recessed rubber', (.009,.014,.018), 0, .76, grain=True)
screen = material('Smoked teal UI', (.004,.012,.017), 0, .5)
white = material('Label ivory', (.65,.78,.81), .15, .55, .25)
amber = material('Warm practical', (1,.45,.12), .1, .3, 4)
cyan = material('Cyan indicator', (.02,.7,.85), .1, .35, 2)
red = material('Fault indicator', (1,.035,.02), .1, .4, 2)
green = material('Ready indicator', (.04,.85,.39), .1, .4, 2)

def put(obj, name, mat, group):
    obj.name = 'RELAY / ' + name
    for col in list(obj.users_collection): col.objects.unlink(obj)
    collections[group].objects.link(obj)
    if mat: obj.data.materials.append(mat)
    return obj

def finish(obj, bevel):
    if bevel:
        mod = obj.modifiers.new('Machined edge', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        obj.modifiers.new('Weighted corner normals', 'WEIGHTED_NORMAL')
    return obj

def box(name, pos, size, mat, group='01 Housing', bevel=.008):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(put(obj, name, mat, group), bevel)

def outline(w, h, c):
    return [(-w/2+c,-h/2),(w/2-c,-h/2),(w/2,-h/2+c),(w/2,h/2-c),(w/2-c,h/2),(-w/2+c,h/2),(-w/2,h/2-c),(-w/2,-h/2+c)]

def ring(name, x, z, w, h, thickness, depth, y, mat, group='01 Housing'):
    outer = outline(w,h,min(.075,h/5))
    inner = outline(w-2*thickness,h-2*thickness,min(.055,(h-2*thickness)/5))
    vertices = [(x+px,py,z+pz) for py in [y-depth/2,y+depth/2] for loop in [outer,inner] for px,pz in loop]
    faces=[]
    for i in range(8):
        j=(i+1)%8
        faces.extend([(i,j,8+j,8+i),(16+i,24+i,24+j,16+j),(i,16+i,16+j,j),(8+i,8+j,24+j,24+i)])
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj=bpy.data.objects.new('RELAY / '+name,mesh)
    collections[group].objects.link(obj)
    mesh.materials.append(mat)
    # Consistent exterior normals on the closed rim.
    import bmesh
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh);bm.free()
    return finish(obj,.004)

def text(name, body, x, z, size, mat=white, y=-.151, align='LEFT'):
    data=bpy.data.curves.new(name,'FONT')
    data.body=body;data.size=size;data.align_x=align;data.extrude=.00015
    obj=bpy.data.objects.new('RELAY / '+name,data)
    collections['05 Interface mockup'].objects.link(obj)
    obj.location=(x,y,z);obj.rotation_euler=(math.pi/2,0,0)
    data.materials.append(mat)
    obj['preview_only']=True
    return obj

def cable(name, points, radius, mat, group='03 Patch cables'):
    data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D'
    data.resolution_u=12;data.bevel_depth=radius;data.bevel_resolution=3
    spline=data.splines.new('BEZIER');spline.bezier_points.add(len(points)-1)
    for p,co in zip(spline.bezier_points,points):
        p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    obj=bpy.data.objects.new('RELAY / '+name,data)
    collections[group].objects.link(obj);data.materials.append(mat)
    return obj

def cylinder(name,pos,radius,length,mat,axis='Y',group='02 Socket modules'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=radius,depth=length,location=pos)
    obj=bpy.context.object
    obj.rotation_euler=(math.pi/2,0,0) if axis=='Y' else (0,math.pi/2,0)
    for p in obj.data.polygons:p.use_smooth=True
    return finish(put(obj,name,mat,group),.002)

# Panel front faces -Y. Dimensions 1.76 x 1.38 metres; center Z=1.55 m.
box('Pressure backing',(0,.115,1.55),(1.72,.09,1.34),graphite)
ring('Outer pressure rim',0,1.55,1.84,1.46,.06,.17,.025,graphite)
ring('Satin edge rail',0,1.55,1.74,1.36,.018,.035,-.078,edge)
ring('Black isolation seal',0,1.55,1.69,1.31,.018,.018,-.101,black)
box('Header glass',(0,-.116,2.095),(1.60,.028,.19),screen,bevel=.014)
box('Footer glass',(0,-.116,.995),(1.60,.028,.23),screen,bevel=.014)
ring('Service aperture',0,1.57,1.61,.83,.035,.09,-.065,bronze)
box('Deep service tray',(0,.052,1.57),(1.54,.035,.76),black,'04 Service internals')
for x in [-.54,-.27,0,.27,.54]:
    box('Tray reinforcing rib',(x,.014,1.57),(.024,.028,.73),graphite,'04 Service internals',.004)
for x in [-.73,.73]:
    box('Practical housing',(x,-.072,1.57),(.028,.03,.65),black)
    box('Warm aperture strip',(x,-.091,1.57),(.009,.009,.59),amber,bevel=.003)
for x in [-.85,.85]:
    for z in [.93,1.55,2.17]:
        cylinder('Captive Torx head',(x,-.078,z),.014,.012,edge)
        box('Fastener slot',(x,-.087,z),(.014,.003,.003),black,bevel=.001)
for x in [-.24,.23,.29]:
    cable('Recessed service loom',[(x,.015,1.93),(x-.03,-.002,1.87),(x-.03,-.002,1.28),(x+.015,.015,1.22)],.009,bronze if x==.29 else graphite,'04 Service internals')
    for z in [1.32,1.82]:box('Loom clamp',(x-.03,-.014,z),(.052,.014,.023),edge,'04 Service internals',.003)

channels=[('POWER',1.80,(.9,.52,.025),'01'),('SIGNAL',1.57,(.015,.58,.7),'02'),('SYNC',1.34,(.04,.5,.18),'03')]
for label,z,color,index in channels:
    insulation=material(label+' woven insulation',color,0,.65,grain=True)
    indicator=material(label+' legend light',color,.1,.4,1.5)
    for side in [-1,1]:
        x=side*.525
        module=box(label+' terminal '+str(side),(x,-.06,z),(.30,.105,.17),graphite,'02 Socket modules',.012)
        module['channel']=label.lower();module['role']='source' if side<0 else 'target'
        ring(label+' label surround',x,z,.265,.123,.007,.008,-.119,indicator,'02 Socket modules')
        box(label+' legend face',(x,-.118,z),(.245,.014,.102),screen,'02 Socket modules',.005)
        text(label+' label '+str(side),label,x,z-.013,.031,white,-.129,'CENTER')
        text(label+' channel '+str(side),index,x-.116,z+.061,.012,indicator,-.121)
        for offset in [-.095,.095]:cylinder(label+' module fastener',(x+offset,-.12,z-.069),.006,.007,edge)
        cylinder(label+' socket',(side*.35,-.061,z),.036,.055,edge,'X')
        cylinder(label+' isolation collar',(side*.315,-.061,z),.029,.025,black,'X')
        plug=cylinder(label+' removable plug '+str(side),(side*.291,-.061,z),.027,.035,bronze if label=='POWER' else edge,'X')
        plug['channel']=label.lower();plug['interaction_role']='cable_end'
        for n in range(4):cylinder(label+' strain relief',(side*(.269-n*.008),-.061,z),.022-n*.001,.006,black,'X')
    # Almost straight: only 7 mm of controlled slack, with aligned connectors.
    obj=cable(label+' patch lead',[(-.245,-.061,z),(-.13,-.071,z-.004),(0,-.075,z-.007),(.13,-.071,z-.004),(.245,-.061,z)],.015,insulation)
    obj['channel']=label.lower();obj['runtime_role']='replace_with_interactive_cable'

text('Brand','CRUZ DEL SUR / CDS-R4',-.70,2.132,.025,cyan)
text('Title','RELAY PATCH PANEL',-.70,2.071,.054)
box('Fault badge',(.61,-.14,2.12),(.25,.015,.07),black,'05 Interface mockup')
text('Fault','OFFLINE',.61,2.107,.026,red,-.152,'CENTER')
text('Instruction','Reconnect the three circuits to restore the long-range link.',-.70,2.012,.021)
text('Circuit count','3 / 3 CIRCUITS CONNECTED',-.70,1.025,.027,green)
ring('Restore button outline',.51,1.037,.43,.09,.009,.01,-.14,green,'05 Interface mockup')
text('Restore label','RESTORE LINK',.51,1.024,.027,white,-.153,'CENTER')
text('Hint','DRAG CABLE  /  CONNECT',-.70,.941,.020)
text('Exit','ESC  /  EXIT',.70,.941,.020,white,-.151,'RIGHT')

# Open maintenance lid: a real hinge pivot, ready for a future open/close animation.
hinge=bpy.data.objects.new('RELAY / Door hinge pivot',None)
collections['01 Housing'].objects.link(hinge);hinge.location=(-.94,0,1.55)
lid=box('Open service door',(-1.35,0,1.55),(.78,.045,1.36),graphite)
lid.parent=hinge
# Explicit local transforms avoid dependency on a not-yet-updated matrix.
lid.location=(-.41,0,0)
for z in [-.42,.42]:
    pin=cylinder('Hinge pin',(-.94,0,1.55+z),.026,.09,edge)
    pin.rotation_euler=(0,0,0)
for z in [-.31,-.23,-.15,-.07,.01]:
    vent=box('Door inset vent',(-1.35,-.027,1.55+z),(.38,.008,.025),black,bevel=.004)
    vent.parent=hinge;vent.location=(-.41,-.027,z)
hinge.rotation_euler.z=math.radians(65)

# Standalone wall section for proportions; not part of the future gameplay asset.
box('Review wall',(0,.24,1.55),(2.3,.12,2.4),graphite,'06 Presentation',.025)
for x in [-1.04,1.04]:
    box('Wall reveal',(x,.15,1.55),(.04,.04,2.22),black,'06 Presentation')
    box('Wall warm guide',(x,.124,1.55),(.012,.012,1.92),amber,'06 Presentation',.003)

world=bpy.data.worlds.new('RELAY / Studio world');world.use_nodes=True
next(n for n in world.node_tree.nodes if n.type=='BACKGROUND').inputs[0].default_value=(.055,.075,.11,1)
next(n for n in world.node_tree.nodes if n.type=='BACKGROUND').inputs[1].default_value=.35
scene.world=world
def area(name,pos,power,color,size):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=size
    obj=bpy.data.objects.new(name,data);collections['06 Presentation'].objects.link(obj)
    obj.location=pos;obj.rotation_euler=(Vector((0,0,1.55))-obj.location).to_track_quat('-Z','Y').to_euler()
area('RELAY / Warm key',(-1.5,-2,3.8),100,(1,.72,.44),1.4)
area('RELAY / Cool fill',(1.8,-1.7,2.1),35,(.42,.72,1),2)
area('RELAY / Aperture fill',(0,-.3,2.05),8,(1,.6,.24),.5)
camera_data=bpy.data.cameras.new('RELAY / Review camera')
camera=bpy.data.objects.new('RELAY / Review camera',camera_data)
collections['06 Presentation'].objects.link(camera)
camera.location=(.22,-3.35,1.95)
camera.rotation_euler=(Vector((-.06,0,1.55))-camera.location).to_track_quat('-Z','Y').to_euler()
camera_data.lens=48;scene.camera=camera
scene.render.resolution_x=1440;scene.render.resolution_y=1080;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(OUT/'relay-panel-preview.png')
scene['design_state']='Connected leads; link still offline until confirmation. Interface is a visual mockup.'
scene['placement_proposal']='Starboard communications station: adjacent maintenance panel, final anchor pending review.'
for screen_ui in bpy.data.screens:
    for area_ui in screen_ui.areas:
        if area_ui.type=='VIEW_3D':
            area_ui.spaces.active.region_3d.view_perspective='CAMERA'
            area_ui.spaces.active.shading.type='MATERIAL'
target=OUT/'cruz-del-sur-relay-panel-v1.blend'
bpy.data.libraries.write(str(target),{scene},fake_user=True,compress=True)
bpy.ops.wm.open_mainfile(filepath=str(target))
# A library-written file has no startup UI. Select its scene and save a normal
# project so reopening displays the review camera instead of an empty viewport.
bpy.context.window.scene=bpy.data.scenes['CDS-R4 / Relay panel study']
for area_ui in bpy.context.screen.areas:
    if area_ui.type=='VIEW_3D':
        area_ui.spaces.active.region_3d.view_perspective='CAMERA'
        area_ui.spaces.active.shading.type='MATERIAL'
        area_ui.spaces.active.shading.use_scene_lights=True
        area_ui.spaces.active.shading.use_scene_world=True
bpy.ops.wm.save_as_mainfile(filepath=str(target))
print('Created standalone relay panel:',target)
