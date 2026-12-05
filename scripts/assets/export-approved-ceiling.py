"""Export the approved visible ceiling/junctions without modifying the live scene."""
import bpy
from pathlib import Path
from collections import defaultdict
ROOT = Path(r'C:/Users/joaqu/Desktop/Space-Portfolio')
source = bpy.context.scene
active = bpy.context.view_layer.objects.active
selected = list(bpy.context.selected_objects)
prefixes = ('CEILING /', 'CEILING POLISH /', 'CEILING BOW /', 'SCULPTED CEILING /', 'CEILING FINISH /', 'BRIDGE FINISH /')
objects = [o for o in source.objects if o.type == 'MESH' and o.name.startswith(prefixes) and not o.hide_render and all(not c.hide_render for c in o.users_collection)]
dg = bpy.context.evaluated_depsgraph_get()
temp = bpy.data.scenes.new('TEMP ceiling export')
materials = {}
groups = defaultdict(list)
try:
    for o in objects:
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        clone = bpy.data.objects.new(o.name, mesh)
        temp.collection.objects.link(clone)
        clone.matrix_world = o.matrix_world.copy()
        for i, original in enumerate(mesh.materials):
            if original not in materials:
                mat = bpy.data.materials.new('CEILING_RUNTIME ' + original.name)
                mat.use_nodes = True
                p = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
                old = next((n for n in original.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                if old:
                    for key in ('Base Color','Metallic','Roughness','Emission Color','Emission Strength'):
                        p.inputs[key].default_value = old.inputs[key].default_value
                mat.use_backface_culling = False
                materials[original] = mat
            mesh.materials[i] = materials[original]
        groups[tuple(m.name for m in mesh.materials)].append(clone)
    bpy.context.window.scene = temp
    for index, parts in enumerate(groups.values()):
        bpy.ops.object.select_all(action='DESELECT')
        for part in parts: part.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts)>1: bpy.ops.object.join()
        parts[0].name = 'APPROVED_CEILING_' + str(index)
    bpy.ops.object.select_all(action='SELECT')
    target = ROOT/'public/models/cruz-del-sur-sculpted-ceiling.glb'
    bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',use_selection=True,use_active_scene=True,export_yup=True,export_animations=False,export_cameras=False,export_lights=False)
    print({'sourceObjects':len(objects),'batches':len(groups),'bytes':target.stat().st_size})
finally:
    bpy.context.window.scene = source
    for o in list(temp.objects):
        mesh=o.data
        bpy.data.objects.remove(o,do_unlink=True)
        if mesh.users==0: bpy.data.meshes.remove(mesh)
    bpy.data.scenes.remove(temp)
    for mat in materials.values():
        if mat.users==0: bpy.data.materials.remove(mat)
    for o in selected: o.select_set(True)
    bpy.context.view_layer.objects.active = active
