"""Blender authoring for the right glove. Local +Z points along the palm,
-Y is the back of the hand. Lengths are mm and animation keys are seconds.
"""
import json
from math import cos, sin, radians, tau

import bpy
from mathutils import Matrix, Quaternion
from eva_glove import (Glove, V, KNIT, RUBBER, graphite, pad, binding, orange,
                       edge, black, suit)


def axes(forward, lateral):
    z = V(forward).normalized()
    y = z.cross(V(lateral)).normalized()
    return Matrix((y.cross(z), y, z)).transposed()


def palm(g):
    # Domed metacarpals, broad at the knuckles, narrow at the elastic seal.
    g.bone('forearm', (0,0,0), (0,0,-220))
    g.bone('wrist', (0,0,0), (0,0,70), 'forearm')
    rows = [(-16,0,0,27,22), (-4,0,0,33,25), (5,0,0,35,26),
            (15,0,0,34,25), (30,-1,0,36,24), (47,-1,0,41,23),
            (60,0,0,43,21), (73,0,0,43,19), (81,-2,0,40,16),
            (87,-6,0,34,11), (91,-9,0,21,6), (92,-10,0,.1,.1)]
    g.solid(rows, (KNIT,graphite), n=32)
    g.solid([(12,-19,0,10,12),(24,-23,1,16,19),(39,-27,3,19,21),
             (52,-28,5,18,18),(65,-28,6,13,14),(74,-27,5,1,1)],
            (KNIT,'393d41'))
    # A piped back panel and orange pull seam leave the knuckles free to fold.
    def back(a,z,d,s):
        for lo,hi in zip(rows, rows[1:]):
            if lo[0] <= z <= hi[0]:
                t = (z-lo[0])/(hi[0]-lo[0])
                x,y,rx,ry = [u+t*(v-u) for u,v in zip(lo[1:],hi[1:])]
                return V((x+(rx+d)*sin(a),y-(ry+d)*cos(a),z))
    for side in [-1,1]:
        g.patch([(z,side*a,w,d) for z,a,w,d in
                 [(6,.60,.34,.2),(13,.58,.38,1.2),(30,.54,.37,2),
                  (47,.49,.34,2),(60,.44,.31,1.9),(67,.43,.24,.2)]],
                lambda i,j:(RUBBER,black if j in (0,11) else '44484c'),back)
        for z in range(12,58,5):
            g.patch([(h,side*(.9-.0029*h),.014,2.4) for h in (z,z+2.7)],
                    (KNIT,edge),back,n=2)
    g.patch([(z,0,w,1.4) for z,w in [(6,.09),(19,.13),(40,.115),(56,.06)]],
            lambda i,j:(RUBBER,orange if 3<=j<9 else binding),back)


def digit(g, name, path, radius, clamp=None):
    """Loft around a bent centreline. Blend weights on both sides of each joint."""
    points = [V(p) for p in path]
    keys = [name+'.'+str(i+1) for i in range(3)]
    for i,key in enumerate(keys):
        g.bone(key,points[i],points[i+1],keys[i-1] if i else 'wrist')

    def weight(t):
        for k in range(3):
            if t < k+.24:
                a = keys[k-1] if k else 'wrist'
                if t <= k-.24:
                    return a
                return a,keys[k],(t-k+.24)/.48
        return keys[2]

    def curve(t):
        i = max(0,min(2,int(t)))
        p,q = points[i:i+2]
        u = (q-p) if i==0 else .5*(q-points[i-1])
        v = (q-p) if i==2 else .5*(points[i+2]-p)
        f = t-i
        return p.lerp(q,f*f*(3-2*f)) + f*(1-f)*((1-f)*u-f*v)

    # Rounded tips and slight creases on the flex lines.
    profile = [(-.32,.12),(-.15,1.02),(0,1.12),(.2,1.1),(.5,1.02),
               (.76,1),(.91,.98),(1,.93),(1.1,.97),(1.3,.98),(1.65,.94),
               (1.84,.93),(2,.87),(2.14,.9),(2.36,.91),(2.57,.89),
               (2.74,.81),(2.86,.68),(2.95,.45),(2.99,.22),(3,.015)]
    def ring(t):
        z = (curve(t+.005)-curve(t-.005)).normalized()
        # Transport the lateral axis as the knuckles flex towards the palm.
        frame = axes(z,(1,0,0) if name!='thumb' else (1,-.45,0))
        for (a,r),(b,s) in zip(profile,profile[1:]):
            if a<=t<=b:
                return curve(t), frame, radius*(r+(s-r)*(t-a)/(b-a))
    def surface(a,section,d):
        center,frame,r = section
        p = center + frame @ V(((r+d)*sin(a),-(r+d)*cos(a),0))
        return clamp(p) if clamp else p
    sections = [ring(t) for t,_ in profile]
    g.skin([[surface(tau*j/16,section,0) for j in range(16)] for section in sections],
           (KNIT,graphite),lambda i:weight(profile[i][0]))

    for a,b in [(.04,.84),(1.13,1.83),(2.13,2.78)]:
        ts = [a,a+.07,(a+b)/2,b-.07,b]
        sections = [ring(t) for t in ts]
        def cap(x,i,d,s):
            return surface(x,sections[i],d*(1-.8*s**6))
        g.patch([(i,0,width,depth) for i,(width,depth) in
                 enumerate([(.53,.1),(.78,1.3),(.81,1.7),(.73,1.2),(.48,.1)])],
                lambda i,j:(RUBBER,black) if i in (0,3) or j in (0,7) else (KNIT,'68696b'),
                cap,lambda i:weight(ts[i]),8)
        for side in (-1,1):
            g.patch([(i,side*1.08,.054,.61) for i in range(5)],
                    (RUBBER,binding),cap,lambda i:weight(ts[i]),2)


def glove(radio):
    g = Glove(1)
    palm(g)
    # Same pressure ring, right clasp, twill and seams as the tablet.
    suit(g,lambda x,y,z:V((x,y,z-20)))
    # Steer the fabric independently of the ring and the contact chain.
    sleeve_end = 'RADIO_SLEEVE_END' if radio else 'CARD_SLEEVE_END'
    g.bone(sleeve_end,(0,0,-226),(0,0,-256),'forearm')
    for i,p in enumerate(g.verts):
        if g.weights[i]!='forearm' or p.z>=-58:
            continue
        t = min(1,(-p.z-58)/168)
        g.weights[i] = ('forearm',sleeve_end,t*(.45+.55*t*(3-2*t)))

    for name,x,h,r,reach,curl in [('middle',-10,86,11,39,56),
                                  ('ring',11,81,10.4,34,49),
                                  ('pinky',30,73,9.5,27,41)]:
        # Tuck the free fingers clear of the reader when pinching the card.
        if not radio:
            curl -= 9
        digit(g,name,[(x,0,h),(x,reach*.71,h+reach*.73),
                      (x-1,curl*.92,h+reach*.32),(x-3,curl,h-14)],r)
    if radio:
        basis = axes((-.27,1,-.07),(1,.27,.035))
        origin = -(basis @ V((-31,5,171)))
        digit(g,'index',[(-30,0,81),(-31,-4,118),(-31,1,148),(-31,5,171)],11.1)
        digit(g,'thumb',[(-29,3,35),(-54,11,59),(-55,27,82),(-40,33,97)],13)
    else:
        basis = axes((-.51,.6,.62),(.82,.13,.56))
        origin = V((106,-83,-106))
        def local(p):
            return basis.transposed() @ (V(p)-origin)
        # Pinch the bottom lip so the fingertips do not pass through the card.
        def contact(p,front):
            q = origin + basis @ p
            if abs(q.x)<43.2 and q.z>=-27.15:
                q.y = min(-1.55,q.y) if front else max(.05,q.y)
            return local(q)
        digit(g,'index',[(-30,0,80),local((42,-13,-51)),local((38,5,-36)),
                         local((30,3,-23))],10.7,lambda p:contact(p,False))
        digit(g,'thumb',[(-29,1,39),local((39,-50,-65)),local((26,-24,-38)),
                         local((25,-5,-15))],13.5,lambda p:contact(p,True))
    def transform(p):
        return origin + basis @ V(p)
    g.verts = [transform(p) for p in g.verts]
    g.bones = {name:(transform(a),transform(b),parent)
               for name,(a,b,parent) in g.bones.items()}
    return g,basis

def animate(rig, basis, timing, radio):
    # The rig pivots at the contact. Opposite rotations at the common wrist
    # pivot let the sleeve follow through while the working digits stay planted.
    def rotate(name, time, axis, degrees):
        pose = rig.pose.bones[name]
        local_axis = pose.bone.matrix_local.to_3x3().transposed() @ axis
        pose.rotation_mode = 'QUATERNION'
        pose.rotation_quaternion = Quaternion(local_axis, radians(degrees))
        pose.keyframe_insert('rotation_quaternion', frame=round(time*100)+1, group=name)

    hit, act, end = timing['contact'], timing['action'], timing['duration']
    if radio:
        free = timing['release']
        travel = [(0,(320,-575,-440),(12,-13,-16),-14),
                  (.19,(102,-224,-95),(8,-9,-6),-9),
                  (.36,(12,-46,-10),(2,-4,1),-3),
                  (hit,(0,0,0),(0,0,0),0),
                  (act,(0,18,0),(0,0,0),2.2),
                  (free-.04,(0,18,0),(0,0,0),2.7),
                  (free,(0,0,0),(0,0,0),1.6),
                  (.84,(58,-172,-51),(5,7,-4),-5),
                  (end,(329,-569,-426),(14,14,-14),-13)]
    else:
        free = timing['holdUntil']
        travel = [(0,(64,-167,-120),(-16,-8,11),-14),
                  (.19,(26,-118,-57),(-10,-5,6),-10),
                  (.36,(5,-37,-8),(-4,1,2),-3),
                  (hit,(0,0,0),(0,0,0),0),
                  (act,(0,0,0),(0,0,0),2.2),
                  (free,(0,0,0),(0,0,0),.5),
                  (free+.135,(11,-67,-15),(-4,4,-6),-5),
                  (end,(73,-184,-121),(-19,10,-13),-15)]
    hinge = basis @ V((1,0,.24))
    for time,location,angles,bend in travel:
        frame = round(time*100)+1
        rig.location = V(location)*.001
        rig.rotation_euler = [radians(v) for v in angles]
        rig.keyframe_insert('location',frame=frame)
        rig.keyframe_insert('rotation_euler',frame=frame)
        rotate('forearm',time,hinge,bend)
        rotate('wrist',time,hinge,-bend)

    for i,digit_name in enumerate(('middle','ring','pinky','thumb','index')):
        if not radio and i>2:
            continue
        # Relax the free fingers in sequence. The index unfolds last on approach.
        angle = [17,14,10,8,-25][i] if radio else [12,10,8][i]
        axis = basis @ V((1,.15 if i<3 else .38,.12))
        for joint,scale in enumerate((.64,.88,.42),1):
            delay = i*.018 + joint*.012
            for time,value in [(0,angle),(.13+delay,angle*.85),
                               (.36+delay,0),(hit,0),(act,-1.7 if i<3 else 0),
                               (free,0),(free+.09+delay*.48,angle*.36),
                               (end,angle)]:
                rotate(digit_name+'.'+str(joint),time,axis,value*scale)

    action = rig.animation_data.action
    action.name = 'EVA radio press' if radio else 'EVA card pinch'
    for layer in action.layers:
        for strip in layer.strips:
            bag = strip.channelbag(rig.animation_data.action_slot)
            for curve in bag.fcurves:
                keys = curve.keyframe_points
                for i,key in enumerate(keys):
                    key.interpolation = 'BEZIER'
                    key.handle_left_type = key.handle_right_type = 'AUTO_CLAMPED'
                    if curve.data_path=='location' and hit<=round((key.co.x-1)/100,2)<=free:
                        # Horizontal tangents match the original button's travel.
                        x,y = key.co
                        key.handle_left_type = key.handle_right_type = 'FREE'
                        key.handle_left = (x-(x-keys[i-1].co.x)/3,y)
                        key.handle_right = (x+(keys[i+1].co.x-x)/3,y)


def build_actions(root):
    timing = json.loads((root/'src/game/world/gestureTiming.json').read_text())
    for mode,scene_name,prefix in [('card','02 Credential present','CREDENTIAL'),
                                  ('radio','03 Radio press','RADIO')]:
        scene = bpy.data.scenes[scene_name]
        bpy.context.window.scene = scene
        scene.frame_set(59)
        radio = mode=='radio'
        for obj in list(scene.objects):
            if obj.name.startswith(prefix+' / '):
                bpy.data.objects.remove(obj,do_unlink=True)
        g,basis = glove(radio)
        rig,_ = g.build(scene,None,prefix)
        if not radio:
            card = scene.objects['FIXTURE / Crew credential']
            card.parent = rig
            card.matrix_parent_inverse = Matrix.Identity(4)
            card.location = (0,-.00075,0)
            card.rotation_euler = (0,0,0)
            reader = scene.objects['FIXTURE / Reader']
            reader.location = (0,.0125,0)
            reader.rotation_euler = (0,0,0)
        animate(rig,basis,timing[mode],radio)
        scene.frame_set(59)
