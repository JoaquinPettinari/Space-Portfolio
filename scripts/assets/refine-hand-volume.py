"""Increase glove volume while preserving distal contact surfaces and rig data."""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
root=Path(r'C:/Users/joaqu/Desktop/Space-Portfolio/docs/assets/astronaut-hands')
assert Path(bpy.data.filepath).name=='astronaut-hands-surface-polished.blend'
report=[]
for suffix in ['L','R']:
 rig=bpy.data.objects['HAND_RIG.'+suffix]
 bones=[b for b in rig.data.bones if '.' in b.name]
 col=bpy.data.collections['HAND / '+('Left' if suffix=='L' else 'Right')]
 for obj in col.objects:
  if obj.type!='MESH' or not obj.name.startswith(('HAND_SURFACE','HAND_STITCHING','Grip pad','Dorsal metacarpal pad')):continue
  changed=0;maximum=0
  for v in obj.data.vertices:
   p=v.co.copy()
   if p.z<.005:continue
   options=[]
   for b in bones:
    axis=b.tail_local-b.head_local;t=max(0,min(1,(p-b.head_local).dot(axis)/axis.length_squared));center=b.head_local+axis*t
    options.append(((p-center).length,b,t,center))
   distance,b,t,center=min(options,key=lambda x:x[0])
   # Preserve distal contact neighbourhoods completely.
   if b.name.endswith('.3') and t>.45:continue
   fade=min(1,max(0,(p.z-.005)/.025))
   palm=Vector((p.x*1.17,p.y*1.24,p.z))
   taper=1 if not b.name.endswith('.3') else max(0,1-t/.45)
   finger=center+(p-center)*(1+.20*taper)
   blend=min(1,max(0,(p.z-.060)/.025))
   if b.name.startswith('thumb') and distance<.021:blend=max(blend,.85)
   q=p.lerp(palm.lerp(finger,blend),fade)
   v.co=q;changed+=1;maximum=max(maximum,(q-p).length)
  obj.data.update();report.append({'object':obj.name,'vertices':changed,'maxDisplacementM':maximum})
bpy.ops.wm.save_as_mainfile(filepath=str(root/'astronaut-hands-volume-review.blend'))
(root/'surface-polish/volume-validation.json').write_text(json.dumps(report,indent=2)+'\n')
print('VOLUME_REVIEW_READY')
