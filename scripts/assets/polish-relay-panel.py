"""Polish the approved relay and review its replacement of the port cargo niche."""
import ast
import bpy
import math
import json
from pathlib import Path
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'docs/assets/relay-panel'
assert Path(bpy.data.filepath).name=='cruz-del-sur-relay-panel-v1.blend'
if bpy.data.is_dirty:
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'relay-v1-live-safety.blend'),copy=True)
scene=bpy.context.scene
collections={c.name.split('RELAY / ')[1]:c for c in scene.collection.children if c.name.startswith('RELAY / ')}
# Reuse the authoring helpers without executing the original scene generator.
tree=ast.parse((ROOT/'scripts/assets/build-relay-panel.py').read_text(encoding='utf-8'))
for node in tree.body:
    if isinstance(node,ast.FunctionDef) and node.name!='text':
        exec(compile(ast.Module(body=[node],type_ignores=[]),'relay-helper','exec'))
def mat(name):return bpy.data.materials['RELAY / '+name]
edge=mat('Brushed titanium');black=mat('Recessed rubber');graphite=mat('Graphite ceramic')
bronze=mat('Warm anodized trim');amber=mat('Warm practical')

# Rougher graphite, fine brushed connector metal, and dark recesses preserve contrast.
for name,rough,metal in [('Graphite ceramic',.46,.52),('Brushed titanium',.32,.82),('Warm anodized trim',.4,.74)]:
    p=next(n for n in mat(name).node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
brushed=material('Connector brushed nickel',(.31,.36,.38),.88,.27)
p=next(n for n in brushed.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
n=brushed.node_tree.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=180
tex=brushed.node_tree.nodes.new('ShaderNodeTexCoord')
mapping=brushed.node_tree.nodes.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(2,40,40)
bump=brushed.node_tree.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.11;bump.inputs['Distance'].default_value=.00012
links=brushed.node_tree.links;links.new(tex.outputs['Generated'],mapping.inputs[0]);links.new(mapping.outputs[0],n.inputs['Vector']);links.new(n.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs['Normal'],p.inputs['Normal'])
for label,z in [('POWER',1.80),('SIGNAL',1.57),('SYNC',1.34)]:
    for side in [-1,1]:
        # Captive bayonet sleeve, seal, locking tabs, and restrained grip flutes.
        cylinder(label+' bayonet ring',(side*.292,-.061,z),.030,.012,brushed,'X')
        cylinder(label+' seal ring',(side*.306,-.061,z),.029,.006,black,'X')
        for angle in range(0,360,45):
            a=math.radians(angle)
            rib=box(label+' grip flute',(side*.288,-.061+math.cos(a)*.029,z+math.sin(a)*.029),(.016,.003,.003),black,'02 Socket modules',.001)
        for offset in [-1,1]:
            box(label+' bayonet latch',(side*.341,-.061,z+offset*.034),(.019,.024,.009),bronze,'02 Socket modules',.002)
        box(label+' lock witness',(side*.294,-.092,z+.002),(.012,.003,.005),mat(label+' legend light'),'02 Socket modules',.001)
    cable_obj=bpy.data.objects['RELAY / '+label+' patch lead']
    assert max(p.co.z for p in cable_obj.data.splines[0].bezier_points)-min(p.co.z for p in cable_obj.data.splines[0].bezier_points)<.008
for x in [-.675,.675]:
    for z in [1.23,1.91]:
        cylinder('Tray captive bolt',(x,-.027,z),.009,.008,edge)
        box('Tray bolt slot',(x,-.033,z),(.009,.002,.002),black,bevel=.0005)
ring('Inner stepped reveal',0,1.57,1.535,.755,.012,.02,-.029,graphite)
for x in [-.70,.70]:
    for z in [1.20,1.94]:
        box('Corner service tab',(x,-.054,z),(.07,.025,.025),edge,bevel=.004)

# Recess fixtures physically at their diffusers; presentation lights are not exported.
for x in [-.72,.72]:
    data=bpy.data.lights.new('RELAY / Warm recessed wash','AREA')
    data.energy=3;data.color=(1,.56,.24);data.shape='RECTANGLE';data.size=.055;data.size_y=.5
    ob=bpy.data.objects.new(data.name,data);collections['06 Presentation'].objects.link(ob)
    ob.location=(x,-.17,1.57);ob.rotation_euler=(Vector((0,.03,1.57))-ob.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(OUT/'relay-panel-polished.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'cruz-del-sur-relay-panel-v2.blend'))
bpy.ops.render.render(write_still=True)

# A second file places this exact asset beside the preserved photograph display.
source=ROOT/'docs/assets/bridge-ceiling-study/bridge-port-display-polished.blend'
with bpy.data.libraries.load(str(source),link=False) as (src,dst):
    dst.collections=[n for n in src.collections if n.startswith(('CURRENT SHELVES /','PORT CORNER /'))]
context=bpy.data.collections.new('CONTEXT / Preserved shelves and photograph')
scene.collection.children.link(context)
for col in dst.collections:context.children.link(col)
bpy.context.view_layer.update()
archived=bpy.data.collections.new('ARCHIVE / Replaced port double niche - hidden')
scene.collection.children.link(archived)
removed=[]
prefixes=('FRONT NICHE -1','Flank structural jamb','Flank header','Flank foot','Flank lower chamfer','Flank ventilation','Restrained safety mark','Niche compact case','Case protection band','Case latch detail','Case recessed grip','Upper compact case','Upper case stripe')
for o in list(context.all_objects):
    if o.type not in {'MESH','CURVE','FONT'} or not o.name.startswith(prefixes):continue
    center=sum((o.matrix_world@Vector(c) for c in o.bound_box),Vector())/8
    if -3.1<center.x<-1.8 and -2.7<center.y<-1.7:
        for col in list(o.users_collection):col.objects.unlink(o)
        archived.objects.link(o);removed.append(o.name)
archived.hide_render=True;archived.hide_viewport=True
assert removed,'Expected the old port niche in the context source'

# The old general back wall is not reintroduced; only the replacement bay is closed.
root=bpy.data.objects.new('RELAY / Installed port module',None);scene.collection.objects.link(root)
for key,col in collections.items():
    if key=='06 Presentation':continue
    for o in list(col.objects):
        if o.parent is None:o.parent=root
root.rotation_euler.z=math.pi;root.scale=(.70,)*3;root.location=(-2.65,-2.13,.465)
# Hinge goes on the photo side; the open lid stays outside the cable sightline
# when approaching from the bridge's central aisle.
hinge=bpy.data.objects['RELAY / Door hinge pivot']
hinge.location.x=.94
for child in hinge.children:child.location.x=abs(child.location.x)
hinge.rotation_euler.z=math.radians(-95)
for o in collections['02 Socket modules'].objects:
    if o.name.startswith('RELAY / Hinge pin'):o.location.x=.94
for o in collections['06 Presentation'].objects:
    if o.type=='MESH':o.hide_render=True;o.hide_set(True)
smooth=box('Port flush replacement wall',(-2.65,-2.24,1.47),(1.43,.09,2.94),graphite,bevel=.012)
# This box was created after parenting; it is authored directly in bridge coordinates.
for x in [-3.35,-1.95]:
    box('Flush wall edge seam',(x,-2.187,1.47),(.012,.008,2.86),black,bevel=.002)
box('Port wall kick rail',(-2.65,-2.17,.14),(1.42,.045,.20),graphite,bevel=.012)
box('Port wall lower guide',(-2.65,-2.144,.25),(1.16,.009,.012),amber,bevel=.003)
box('Port wall top guide',(-2.65,-2.144,2.73),(1.16,.009,.012),amber,bevel=.003)
box('Corner floor review',(-3.2,-1.2,-.08),(3.8,2.7,.1),graphite,'06 Presentation',.01)
for name,pos,power,color,size in [
    ('Corner key',(-2.3,.5,3.8),150,(1,.72,.44),2),
    ('Corner fill',(-5,.2,2.2),60,(.52,.72,1),2),
]:
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.size=size
    ob=bpy.data.objects.new(name,data);collections['06 Presentation'].objects.link(ob)
    ob.location=pos;ob.rotation_euler=(Vector((-3,-2,1.6))-ob.location).to_track_quat('-Z','Y').to_euler()
for o in list(collections['06 Presentation'].objects):
    if o.type=='LIGHT' and o.name.startswith('RELAY /'):o.hide_render=True;o.hide_set(True)
camera=scene.camera;camera.location=(-.7,2.0,2.15)
camera.rotation_euler=(Vector((-3.05,-2.05,1.55))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens=48
scene.render.resolution_x=1440;scene.render.resolution_y=1000
scene.render.filepath=str(OUT/'relay-port-placement.png')
scene['placement_proposal']='Port side of bridge entrance; replace old two-box front niche; retain photograph display and corridor shelves.'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA'
# Embed the existing photographs in the review file rather than relying on temp paths.
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'cruz-del-sur-relay-port-placement.blend'))
bpy.ops.render.render(write_still=True)
(OUT/'port-placement-validation.json').write_text(json.dumps({'archivedOldNicheObjects':removed,'preservedPortObjects':len([o for o in context.all_objects if o.name.startswith('PORT CORNER /')]),'panelScale':.70,'panelOriginBlender':list(root.location),'runtimeExported':False},indent=2))
print('Saved polished standalone panel and port placement study.',len(removed),'old niche objects archived')
