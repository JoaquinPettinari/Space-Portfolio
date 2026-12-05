"""Non-destructive glove refinement. Keep bones, weights, actions and contact tips."""
from pathlib import Path
import bpy, math, hashlib, json
from mathutils import Vector
ROOT=Path(r'C:/Users/joaqu/Desktop/Space-Portfolio/docs/assets/astronaut-hands')
assert Path(bpy.data.filepath).name=='astronaut-hands.blend'
out=ROOT/'surface-polish';out.mkdir(exist_ok=True)
def rig_signature():
 return hashlib.sha256(repr([(o.name,[(b.name,tuple(b.head_local),tuple(b.tail_local)) for b in o.data.bones],[(b.name,tuple(b.rotation_euler)) for b in o.pose.bones]) for o in bpy.data.objects if o.type=='ARMATURE']).encode()).hexdigest()
def weight_signature():
 return hashlib.sha256(repr([(o.name, [[(g.group,g.weight) for g in v.groups] for v in o.data.vertices]) for o in bpy.data.objects if o.type=='MESH']).encode()).hexdigest()
before_rig=rig_signature();before_weights=weight_signature()
report=[]
for suffix in ['L','R']:
 rig=bpy.data.objects['HAND_RIG.'+suffix]
 segments=[b for b in rig.data.bones if '.' in b.name]
 for obj in bpy.data.collections['HAND / '+('Left' if suffix=='L' else 'Right')].objects:
  if obj.type!='MESH' or not (obj.name.startswith(('HAND_SURFACE','HAND_STITCHING','Grip pad','Dorsal metacarpal pad','HAND_SLEEVE'))):continue
  changed=0;maximum=0
  for vertex in obj.data.vertices:
   p=vertex.co.copy();q=p.copy()
   if obj.name.startswith('HAND_SLEEVE'):
    # Low-amplitude asymmetric creasing over the existing tailored sleeve.
    if -.19<p.z<-.035:
     fade=math.sin(math.pi*(p.z+.19)/.155)**2
     angle=math.atan2(p.y,p.x)
     amount=.00055*fade*math.sin(95*p.z+2*angle)*math.sin(3*angle+.5)
     radial=Vector((p.x,p.y,0))
     if radial.length: q+=radial.normalized()*amount
   elif p.z>.045:
    candidates=[]
    for bone in segments:
     axis=bone.tail_local-bone.head_local
     t=max(0,min(1,(p-bone.head_local).dot(axis)/axis.length_squared))
     center=bone.head_local+axis*t
     candidates.append(((p-center).length,bone,t,center))
    distance,bone,t,center=min(candidates,key=lambda item:item[0])
    # Do not touch distal segments: these drive tablet/card/radio contact.
    if not bone.name.endswith('.3') and distance<.018:
     dorsal=max(0,min(1,-p.y/.008))
     rootfade=min(1,max(0,(p.z-.055)/.02))
     joint=math.exp(-((t-.92)/.16)**2)
     fold=math.exp(-((t-.78)/.07)**2)
     scale=1-(.065*joint+.025*fold)*dorsal*rootfade
     q=center+(p-center)*scale
   delta=(q-p).length
   if delta>1e-9: vertex.co=q;changed+=1;maximum=max(maximum,delta)
  obj.data.update()
  report.append({'object':obj.name,'changedVertices':changed,'maxDisplacementM':maximum})
# Keep existing weave graphs; adjust physical scale/relief instead of layering shaders.
for name in ['Graphite woven glove','Reinforced finger pads','Ivory pressure fabric']:
 mat=bpy.data.materials['HAND / '+name]
 p=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 p.inputs['Specular IOR Level'].default_value=.20
 p.inputs['Sheen Weight'].default_value=.16 if name=='Ivory pressure fabric' else .12
 for node in mat.node_tree.nodes:
  if node.type=='BUMP':
   node.inputs['Distance'].default_value=.00018 if name=='Ivory pressure fabric' else .00013
   node.inputs['Strength'].default_value=.32
assert rig_signature()==before_rig
assert weight_signature()==before_weights
bpy.context.scene['surface_polish']='Joint compression and sleeve microfolds; distal segments preserved'
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'astronaut-hands-surface-polished.blend'))
(out/'validation.json').write_text(json.dumps({'rigUnchanged':True,'weightsUnchanged':True,'source':'astronaut-hands.blend','candidate':'astronaut-hands-surface-polished.blend','objects':report},indent=2)+'\n')
print('SURFACE_POLISH_SAVED',sum(r['changedVertices'] for r in report))
