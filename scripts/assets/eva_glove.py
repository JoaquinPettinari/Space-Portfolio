"""Shared EVA glove surfaces, skinning and suit hardware. Units are mm."""
from math import cos, sin, tau
import bpy
import numpy as np
from mathutils import Vector

V = Vector

# One repeating twill shared by the stretch knit and the pressure garment.
# Four materials per hand. The coloured seams and trim use the same UV stream.
def twill():
    y, x = np.mgrid[:128, :128] * (tau / 128)
    warp = np.sin(11*x + 3*y) * np.cos(11*y - 3*x)
    weft = np.sin(7*x + 7*y)
    shade = .85 + .15*warp + .08*weft + .035*np.sin(20*x-20*y)
    shade += np.random.default_rng(7).normal(0, .023, shade.shape)
    pixels = np.ones((128,128,4), dtype=np.float32)
    pixels[:,:,:3] = np.clip(shade[:,:,None], .62, 1)
    image = bpy.data.images.new('CDS pressure twill',128,128,alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


def material(name, rough, metal=0, fabric=False, led=False):
    mat = bpy.data.materials.new(name)
    tree = mat.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    color = tree.nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Finish'
    source = color.outputs['Color']
    if fabric:
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = twill()
        mix = tree.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        tree.links.new(source,mix.inputs[6])
        tree.links.new(tex.outputs['Color'],mix.inputs[7])
        source = mix.outputs[2]
    tree.links.new(source,shader.inputs['Base Color'])
    if led:
        shader.inputs['Emission Color'].default_value = (.018,.92,1,1)
        shader.inputs['Emission Strength'].default_value = 1.8
    return mat


materials = [material('Grip / woven pressure cloth',.86,fabric=True),
             material('Grip / injection moulded pads',.57),
             material('HAND / Brushed wrist alloy • EVA',.34,.54),
             material('Grip / local telemetry',.38,led=True)]
KNIT, RUBBER, METAL, LED = range(4)
black='191d21'
ink='0e1318'
graphite='41464c'
pad='60646a'
binding='272a31'
edge='92918c'
chalk='ede9db'
orange='ff791a'
alloy='73777b'
aqua='56ffff'


class Glove:
    def __init__(self, side):
        self.side = side
        self.verts, self.faces, self.weights, self.finish = [], [], [], []
        self.bones = {}
        self.uvs = []

    def bone(self, name, start, end, parent=None):
        self.bones[name] = (start,end,parent)

    def skin(self, rings, styles, bone, wrap=True):
        # Connect cross sections in order, with physical UV density per face.
        count = len(rings[0])
        first = len(self.verts)
        knit = callable(styles) or styles[0]==KNIT
        circumference=max(sum((p-r[j-1]).length for j,p in enumerate(r)) for r in rings)
        step=circumference/(count*16) if knit else 0
        v=0
        for i, ring in enumerate(rings):
            self.verts.extend(ring)
            self.weights.extend([bone(i) if callable(bone) else bone]*count)
            if not i:
                continue
            last=v
            v+=(ring[0]-rings[i-1][0]).length/16 if knit else 0
            for j in range(count if wrap else count-1):
                a = first+(i-1)*count+j
                b = first+(i-1)*count+(j+1)%count
                self.faces.append((a,b,b+count,a+count))
                self.uvs.append(((j*step,last),((j+1)*step,last),((j+1)*step,v),(j*step,v)))
                self.finish.append(styles(i-1,j) if callable(styles) else styles)

    def solid(self, rows, style, bone='wrist', n=24, frame=lambda x,y,z:V((x,y,z))):
        rings = [[frame(x+rx*cos(tau*j/n), y+ry*sin(tau*j/n), z)
                  for j in range(n)] for z,x,y,rx,ry in rows]
        self.skin(rings,style,bone)

    def patch(self, rows, style, frame, bone='wrist', n=12):
        # Raised leather patches follow a curved surface; pinched ends are bevels.
        rings = [[frame(center+width*(j*2/n-1),h,depth,j*2/n-1)
                  for j in range(n+1)] for h,center,width,depth in rows]
        self.skin(rings,style,bone,False)

    def build(self, scene, parent, prefix="TABLET"):
        side = self.side
        def pos(p):
            return (side*p[0]*.001,p[1]*.001,p[2]*.001)
        name = prefix + ' / HAND_RIG.' + ('R' if side>0 else 'L')
        arm = bpy.data.armatures.new(name)
        rig = bpy.data.objects.new(name,arm)
        scene.collection.objects.link(rig)
        rig.parent=parent
        rig['tailored_grip']=True
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='EDIT')
        for key,(a,b,up) in self.bones.items():
            bone=arm.edit_bones.new(key)
            bone.head, bone.tail = pos(a), pos(b)
            if up:
                bone.parent = arm.edit_bones[up]
        bpy.ops.object.mode_set(mode='OBJECT')
        for bone in rig.pose.bones:
            bone.rotation_mode='XYZ'
        mesh = bpy.data.meshes.new('EVA pressure glove')
        mesh.from_pydata([pos(p) for p in self.verts],[],self.faces)
        for mat in materials:
            mesh.materials.append(mat)
        uv = mesh.uv_layers.new(name='Woven')
        colors = mesh.color_attributes.new(name='Finish', type='BYTE_COLOR',domain='CORNER')
        for f,(mat,tint) in zip(mesh.polygons,self.finish):
            f.material_index = mat
            f.use_smooth = True
            rgb = tuple(v/255 for v in bytes.fromhex(tint))+(1,)
            for i,coord in zip(f.loop_indices,self.uvs[f.index]):
                uv.data[i].uv=coord
                colors.data[i].color_srgb = rgb
        if side<0:
            mesh.flip_normals()
        mesh.update()
        ob=bpy.data.objects.new(name+'_MESH',mesh)
        scene.collection.objects.link(ob)
        ob.parent=rig
        groups = {k:ob.vertex_groups.new(name=k) for k in self.bones}
        for i,weight in enumerate(self.weights):
            if isinstance(weight, str):
                groups[weight].add([i],1,'REPLACE')
            else:
                a,b,t = weight
                groups[a].add([i],1-t,'REPLACE')
                groups[b].add([i],t,'REPLACE')
        ob.modifiers.new('Armature','ARMATURE').object=rig
        return rig,ob

def tablet_arm(x,y,z):
    # The sleeve axis tilts out of the silhouette of the tablet.
    point = V((236+.925*x+.04*y-.36*z, 7+.995*y+.10*z, -71+.36*x-.091*y+.925*z))
    # Flatten only the inside of the seal where it rests on the corner.
    point.x = max(point.x, 195.5 - max(0,abs(point.y)-15)*.65)
    return point


def suit(g, arm=tablet_arm):

    # Cordura folds gather towards the rigid neck. Break the highlight at
    # the stitched side panels instead of adding a second opaque sleeve.
    def cloth(a,z,offset=0):
        t = min(1,max(0,(-z-18)/30))
        pleat = (1.75*sin(z*.34+1.9*sin(a*3)) + 1.25*sin(a*8+z*.15)
                 + 1.05*sin(a*3-z*.24) + .6*sin(15*a+z*.31))
        r = 39 + t*(17+pleat) + offset
        return arm(r*cos(a),.90*r*sin(a),z)

    levels=list(range(-206,-96,10))+list(range(-96,-14,2))
    g.skin([[cloth(tau*j/48,z) for j in range(48)] for z in levels],
           lambda i,j:(KNIT,'b4ae9e' if i>=len(levels)-7 else chalk),'forearm')
    for a,w,col in [(-2.37,.125,orange),(-2.55,.035,binding),(-1.99,.07,'b2aea5'),(-1.92,.035,pad)]:
        g.patch([(z,a,w,1.3) for z in levels],
                lambda i,j:(KNIT,col if 0<j<7 else '877f74'),
                lambda x,z,d,s:cloth(x,z,d-.35*s*s),'forearm',8)
    for a in (-2.56,-1.98):
        for z in range(-138,-27,4):
            g.patch([(z,a,.008,1.9),(z+2.3,a,.008,1.9)],
                    (KNIT,'ece5d6'),lambda x,z,d,s:cloth(x,z,d),'forearm',2)

    # Turned locking ring, two flexible seals and an inset safety stripe.
    lands=[(-29,38,RUBBER,black),(-26,48,METAL,alloy),(-25,49,METAL,edge),(-23,49,RUBBER,ink),
           (-22,47,RUBBER,black),(-20,47,METAL,alloy),(-19,49,METAL,edge),(-18,49,RUBBER,orange),
           (-13,49,METAL,alloy),(-12,49,RUBBER,ink),(-11,47,RUBBER,black),
           (-9,47,METAL,graphite),(-8,49,METAL,alloy),(-6,49,METAL,edge),(-5,48,RUBBER,black),
           (2,48,RUBBER,binding),(4,46,RUBBER,graphite),(5,45,RUBBER,ink),
           (7,43,METAL,alloy),(9,43,METAL,edge),(10,40,RUBBER,black),
           (11,40,KNIT,'c9c4b8'),(13,41,KNIT,chalk),(19,40,KNIT,'b5ac99'),
           (20,40,RUBBER,binding),(21,40,RUBBER,black),(22,37,RUBBER,graphite),
           (24,38,RUBBER,black),(26,34,RUBBER,black),(27,26,RUBBER,black)]
    g.solid([(z,0,0,r,r*.85) for z,r,_,_ in lands],lambda i,j:lands[i][2:],'forearm',48,arm)
    # Recessed latch blocks with ribbed edges.
    for j in range(10):
        a=tau*j/10
        g.patch([(-7,a,.108,49),(-5,a,.122,50),(2,a,.122,50),(4,a,.104,47)],
                lambda i,k:(RUBBER,black if i!=1 or k%3==0 else pad),
                lambda x,z,d,s:arm(d*cos(x),d*.85*sin(x),z),'forearm',9)
    # Canted electronics pod, separate gasket, metal bezel, inset glass.
    # X follows the face of the pod; depth is positive towards the operator.
    def pod(x,z,d,s=0):
        return arm(-16+.78*x-.42*d,-38-.36*x-.91*d,.87*z-5)
    def panel(x,z,w,h,base,depth,corner,mat,color):
        def loop(shrink,d):
            a,b=w/2-shrink,h/2-shrink
            return [pod(x+u,z+v,d) for u,v in
                 [(-a+corner,-b),(a-corner,-b),(a,-b+corner),(a,b-corner),
                  (a-corner,b),(-a+corner,b),(-a,b-corner),(-a,-b+corner)]]
        bevel=min(.96,w*.12,h*.12)
        g.skin([loop(0,base),loop(0,depth-.38),loop(bevel,depth),loop(bevel+.08,depth)],
               lambda i,j:(mat,edge if mat==METAL and i==1 else color),'forearm')
        g.patch([(z-h/2+bevel,x,w/2-corner-bevel,depth),
                 (z-h/2+bevel+corner,x,w/2-bevel,depth),
                 (z+h/2-bevel-corner,x,w/2-bevel,depth),
                 (z+h/2-bevel,x,w/2-corner-bevel,depth)],(mat,color),pod,'forearm',2)
    panel(0,0,42,36,-8,3,5,RUBBER,black)
    if g.side>0:
        # Mechanical clasp opposite the left wrist display.
        panel(0,0,37,30,2,5,3,METAL,alloy)
        panel(0,0,29,23,4.7,5.8,2,RUBBER,ink)
        for x in (-9,-6,-3,0,3,6,9):
            panel(x,0,1.9,17,5.6,6.8,.3,RUBBER,graphite)
        panel(16,0,2.5,12,4.9,5.6,.4,LED,aqua)
        return
    panel(0,0,37,32,2,5,4,METAL,alloy)
    panel(0,0,31,26,4.7,6,3,RUBBER,ink)
    panel(0,0,25,21,5.8,6.7,2,RUBBER,'102932')
    for x in (-16,16):
        for z in (-10,10):
            panel(x,z,2.4,2.4,5,5.6,.5,RUBBER,black)
    # Raised chevron and two charge segments on the left gauntlet.
    for direction in (-1,1):
        g.patch([(0,direction*5,1.2,7),(7,direction*.25,1,7)],(LED,aqua),pod,'forearm',2)
    panel(0,-.4,12,1.8,6.8,7.3,.18,LED,aqua)
    for x in (-5,5):
        panel(x,-6,8,2.4,6.8,7.3,.25,LED,aqua)
