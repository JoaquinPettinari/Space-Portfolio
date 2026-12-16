"""Export a saved, editable bay from a disposable background Blender session."""
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]


def export_module(bay, version):
    # Apply modifiers and join only in the throwaway background session.
    bpy.ops.object.select_all(action='DESELECT')
    groups = {}
    for obj in bay.objects:
        obj.select_set(True)
        groups.setdefault((obj['assembly'], obj.data.materials[0]), []).append(obj)
    bpy.context.view_layer.objects.active = bay.objects[0]
    bpy.ops.object.convert(target='MESH')
    for obj in bay.objects:
        # Keep non-textured parts compatible with the roof and sill batches.
        material = obj.data.materials[0]
        if not (material.use_nodes and any(n.type == 'TEX_IMAGE' for n in material.node_tree.nodes)):
            for layer in list(obj.data.uv_layers):
                obj.data.uv_layers.remove(layer)
    for (assembly, material), objects in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        if len(objects) > 1:
            bpy.ops.object.join()
        objects[0].name = version + '_' + assembly + '__' + material.name
    for obj in bay.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(ROOT / 'public/models/cruz-del-sur-panoramic-bay.glb'),
                             use_selection=True, export_format='GLB', export_animations=False,
                             export_vertex_color='ACTIVE', export_lights=False, export_cameras=False,
                             export_image_format='JPEG', export_image_quality=90)
