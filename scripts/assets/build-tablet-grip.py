"""Blender 5.3: build the four EVA gestures from the pressure-suit scenes.
All measurements below are millimetres in the tablet's local space (+Y aft).
Keep the original timing, fixtures and animated tablet assembly.
"""
from pathlib import Path
from math import cos, sin, pi, tau
import bpy
import numpy as np
import sys

ROOT = Path(__file__).resolve().parents[2]
DOC = ROOT / 'docs/assets/astronaut-hands'
bpy.ops.wm.open_mainfile(filepath=str(DOC / 'hand-gestures-pressure.blend'))
bpy.context.preferences.filepaths.save_version = 0
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
# Create shared materials only after Blender has opened the base file.
from eva_glove import Glove, V, KNIT, RUBBER, graphite, pad, binding, orange, edge, black, suit
from eva_actions import build_actions

def hand(g):
    g.bone('forearm',(296,-11,-235),(236,7,-71))
    g.bone('wrist',(236,7,-71),(204,14,9),'forearm')
    # The palm turns around the edge. Keep clear of the 195 mm outer bumper.
    palm = [(-81,237,6,25,24),(-68,232,8,33,27),(-58,228,8,34,28),
            (-46,229,10,37,29),(-34,225,11,35,30),(-19,220,13,32,29),
            (-4,217,15,29,26),(12,214,18,25,21),(22,210,21,19,16),
            (29,206,23,11,11),(32,202,24,4,4),(33,201,24,.2,.2)]
    g.solid(palm,(KNIT,graphite),frame=lambda x,y,z:V((max(195.4,x),y,z)),n=32)
    # Flexed rear fingers. The raised battery hatch is 5.5 mm deeper than the shell.
    for name,z,tip,slope,r in [('index',21,110,17,10.8),('middle',0,101,17,11.2),
                                ('ring',-21,109,11,10.8),('pinky',-41,129,6,9.3)]:
        length = 213-tip
        def joint(t):
            return (213-t*length,26+5*sin(t*pi),z+slope*t)
        keys=[name+'.'+str(j+1) for j in range(3)]
        for i,(start,end) in enumerate([(0,.41),(.41,.73),(.73,1)]):
            g.bone(keys[i],joint(start),joint(end),keys[i-1] if i else 'wrist')
        ts=[0,.035,.08,.24,.36,.39,.41,.435,.48,.6,.69,.72,.74,.76,.82,.9,.94,.98,1,1.01]
        widths=[.1,1.17,1.21,1.11,1.05,1.01,.94,1.03,1.03,.996,.95,.91,.84,.91,.93,.9,.83,.62,.35,.05]
        rings=[]
        for t,k in zip(ts,widths):
            cx,cy,cz=joint(t)
            ring=[]
            for j in range(16):
                a=tau*j/16
                cy2=cy+r*k*sin(a)
                ring.append(V((cx,max(17.65 if cx<135 else 13.1,cy2),cz+r*k*cos(a))))
            rings.append(ring)
        g.skin(rings,lambda i,j:(RUBBER,pad) if i in (3,4,8,9,14,15,16) and 2<=j<6 else (KNIT,graphite),
               lambda i:keys[0 if ts[i]<.41 else 1 if ts[i]<.73 else 2])

    # Opposing thumb, with a padded thenar eminence, knuckle and flattened pad.
    g.bone('thumb.1',(224,0,-45),(203,-21,-16),'wrist')
    g.bone('thumb.2',(203,-21,-16),(191,-26,12),'thumb.1')
    g.bone('thumb.3',(191,-26,12),(184,-24,36),'thumb.2')
    profile = [
        (-64,227,-6,17,12),(-56,223,-8,22,15),(-46,217,-10,24,18),
        (-36,213,-12,24,19),(-28,208,-16,22,18),(-21,203,-19,20,17),
        (-15,201,-21,18.5,16),(-11,199,-22,18,15.5),(-7,197,-23,17,15),
        (0,194,-24,16.5,14.5),(6,192,-25,16,14),(9,191,-25,15.5,13.6),
        (11,190,-25,14.6,13),(13,189,-25,15,13.3),(16,188,-25,15,13.2),
        (22,186,-25,14.7,12.7),(27,185,-24.8,14.3,12.3),(32,184,-24,13.6,11.6),
        (36,183.5,-23.5,12.2,10.2),(39,183.4,-23.6,10,8.8),
        (41,183.4,-23.8,6.7,6),(42,183.4,-24,3.8,3.4),(42.3,183.4,-24,.2,.2)]
    def thumb_joint(z):
        return 'thumb.3' if z>=12 else 'thumb.2' if z>=-16 else 'thumb.1'
    def contact(x,y,z):
        y=min(y,-15+max(0,x-195)*1.6)
        return V((x,y,z*.91))
    g.solid(profile,(KNIT,graphite),lambda i:thumb_joint(profile[i][0]),32,contact)
    def thumb(x,z,depth,s):
        cx,cy,rx,ry=[np.interp(z,heights,col) for col in columns]
        return V((cx+x*rx,cy-ry*max(0,1-x*x)**.5-depth,z*.91))
    heights,*columns=zip(*profile)
    # Piped edges run beside the three articulated caps, not across the bend.
    for direction in (-1,1):
        for x,width,depth,tint in [(.78,.067,.85,black),(.78,.018,1.02,edge)]:
            g.patch([(z,x*direction,width,depth) for z in range(-43,39,2)],
                    (RUBBER,tint),thumb,lambda i:thumb_joint(i*2-43),4)
        for z in range(-36,37,4):
            g.patch([(h,.665*direction,.018,.64) for h in (z,z+2)],
                    (KNIT,'b8a68a'),thumb,thumb_joint(z),2)
    for a,b,w in [(-46,-20,.54),(-16,8,.59),(13,35,.58)]:
        steps=[(a,.65,.25),(a+1,.9,1),(a+2,1,1.65),((a+b)/2,1,2),
               (b-2,.94,1.75),(b-1,.85,1.4),(b,.62,.3)]
        g.patch([(z,0,w*k,d) for z,k,d in steps],
                lambda i,j:(RUBBER,black) if i in (0,5) or j in (0,11) else (KNIT,'68696b'),
                lambda x,z,d,s:thumb(x,z,d*(1-.7*s**6),s),thumb_joint(a+3))
        for z in (a+5,a+8):
            g.patch([(z,0,.36,2.35),(z+.65,0,.36,2.40)],(RUBBER,binding),thumb,thumb_joint(z))
    # A curved gusset fills the thumb web and joins the palm at the cuff.
    rows = [(-58,228,-8,23,17),(-49,228,-10,26,18),(-36,225,-10,26,19),
            (-23,223,-7,23,18),(-10,221,-3,22,17),(3,217,4,18,13),
            (13,213,12,10,7),(20,211,20,5,5),(22,210,21,.1,.1)]
    g.solid(rows,(KNIT,'383b40'),n=24)
    zs,*dims=zip(*rows)
    def gusset(x,z,d,s):
        cx,cy,rx,ry=[np.interp(z,zs,col) for col in dims]
        return V((cx+x*rx,cy-ry*max(0,1-x*x)**.5-d,z))
    g.patch([(z,.22,w,1.25) for z,w in [(-54,.27),(-50,.44),(-32,.45),(-20,.37),(-12,.31),(-8,.14)]],
            lambda i,j:(RUBBER,orange if 2<=j<5 else binding),gusset)
    for z in range(-49,-14,4):
        g.patch([(h,.42,.035,1.65) for h in (z,z+2)],(KNIT,edge),gusset,n=2)

# Both clips carry exactly the same grip. The animated assembly still drives
# the entire movement, including the original screen and hand anchors.
scenes=[bpy.data.scenes['01 Tablet '+mode] for mode in ('raise','lower')]
for i,scene in enumerate(scenes):
    bpy.context.window.scene=scene
    scene.frame_set(1 if i else 81)
    parent=next(o for o in scene.objects if o.name.startswith('TABLET_ASSEMBLY'))
    for obj in list(scene.objects):
        if not obj.name.startswith(('TABLET_raise / ', 'TABLET_lower / ')):
            continue
        if obj.type in {'MESH','ARMATURE'} or 'CARD_PINCH' in obj.name or 'FINGERTIP_INDEX' in obj.name:
            bpy.data.objects.remove(obj,do_unlink=True)
    for side in (-1,1):
        glove=Glove(side)
        hand(glove)
        suit(glove)
        rig,mesh=glove.build(scene,parent)
        print(mesh.name,len(mesh.data.vertices),'vertices',len(mesh.data.polygons),'faces')
build_actions(ROOT)
bpy.context.window.scene=scenes[0]
bpy.context.scene.frame_set(81)
bpy.ops.wm.save_as_mainfile(filepath=str(DOC/'hand-gestures-eva.blend'),compress=True)
