"""Convert the original CC0 Kenney pack. Run: blender -b --python scripts/prepare-survivor-character.py.

The game uses a baked idle body and complete weighted FBX arms with fixed-length
first-person IK. The original rig and animations remain in source/.
"""
import hashlib
import json
import pathlib
import tempfile
import zipfile

import bpy
import bmesh
from mathutils import Vector

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/characters/kenney-survivors'
ARCHIVE = OUT / 'source/kenney_animated-characters-survivors.zip'

with tempfile.TemporaryDirectory(prefix='kenney-survivor-') as directory:
    with zipfile.ZipFile(ARCHIVE) as pack:
        pack.extractall(directory)
    source = pathlib.Path(directory)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(source / 'Model/characterMedium.fbx'))
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    body = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
    material = bpy.data.materials.new('Survivor Male B')
    material.use_nodes = True
    shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Roughness'].default_value = 0.9
    texture = material.node_tree.nodes.new('ShaderNodeTexImage')
    texture.image = bpy.data.images.load(str(source / 'Skins/survivorMaleB.png'))
    material.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
    body.data.materials.clear()
    body.data.materials.append(material)

    # Use the ORIGINAL bundled idle pose for both body and arms. Animation FBXs
    # carry different bind orientations from the model's targeting pose, so
    # copying their local action quaternions onto the model would be incorrect.
    bpy.ops.import_scene.fbx(filepath=str(source / 'Animations/idle.fbx'))
    idle_rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and o != rig)
    idle = next(a for a in bpy.data.actions if a.name.endswith('|Idle'))
    idle_rig.animation_data.action = idle
    if hasattr(idle_rig.animation_data, 'action_slot') and idle.slots:
        idle_rig.animation_data.action_slot = idle.slots[0]
    bpy.context.scene.frame_set(1)
    bpy.context.view_layer.update()
    for bone in sorted(rig.pose.bones, key=lambda b: len(b.parent_recursive)):
        if bone.name in idle_rig.pose.bones:
            bone.matrix = idle_rig.pose.bones[bone.name].matrix.copy()
            bpy.context.view_layer.update()
    evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    reference = bpy.data.meshes.new_from_object(evaluated)
    points = [body.matrix_world @ v.co for v in reference.vertices]
    bottom = min(p.z for p in points)
    scale = 1.8 / (max(p.z for p in points) - bottom)

    def export(mesh, name, arm=None):
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.clear()
        mesh.materials.append(material)
        if arm:
            obj['viewArm'] = json.dumps(arm)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.export_scene.gltf(filepath=str(OUT / (name + '.glb')), export_format='GLB',
            use_selection=True, export_animations=False, export_materials='EXPORT', export_extras=True)
        bpy.data.objects.remove(obj, do_unlink=True)

    # Preserve each complete arm, its shirt sleeve, UVs and original blend
    # weights. Hands and fingers are unmodified from the original idle pose.
    # UV1 transports two blend weights; no manual finger/wrist posing is used.
    for side in ['Right', 'Left']:
        mesh = reference.copy()
        upper_ids = {g.index for g in body.vertex_groups if g.name in [side + 'Shoulder', side + 'Arm']}
        fore_ids = {g.index for g in body.vertex_groups if g.name == side + 'ForeArm'}
        hand_ids = {g.index for g in body.vertex_groups if g.name.startswith(side + 'Hand')}
        # Cut at the upper arm, not at the clavicle: otherwise chest/collar
        # triangles follow the arm and can stick into the first-person frame.
        group_ids = {g.index for g in body.vertex_groups if g.name == side + 'Arm'} | fore_ids | hand_ids
        keep = {v.index for v in body.data.vertices
                if sum(g.weight for g in v.groups if g.group in group_ids) > 0.5}
        weights = mesh.uv_layers.new(name='ArmWeights')
        for loop in mesh.loops:
            vertex = body.data.vertices[loop.vertex_index]
            upper = sum(g.weight for g in vertex.groups if g.group in upper_ids)
            fore = sum(g.weight for g in vertex.groups if g.group in fore_ids)
            hand = sum(g.weight for g in vertex.groups if g.group in hand_ids)
            total = upper + fore + hand or 1
            weights.data[loop.index].uv = (upper / total, 1 - fore / total)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS')
        # Only the cut at the shoulder is capped. No vertices are added or moved.
        boundary = [e for e in bm.edges if e.is_boundary]
        if boundary:
            bmesh.ops.holes_fill(bm, edges=boundary, sides=0)
        wrist = rig.matrix_world @ rig.pose.bones[side + 'Hand'].head
        elbow = rig.matrix_world @ rig.pose.bones[side + 'ForeArm'].head
        axis_y = (wrist - elbow).normalized()
        thumb = rig.matrix_world @ rig.pose.bones[side + 'HandThumb1'].head - wrist
        axis_x = (thumb - axis_y * thumb.dot(axis_y)).normalized()
        if side == 'Right':
            axis_x.negate()
        axis_z = axis_x.cross(axis_y).normalized()
        # One rigid basis change, derived from the original posed rig. Unlike
        # independent Euler edits, it cannot change the shape of the hand.
        def canonical(point):
            p = (point - wrist) * scale
            return Vector((p.dot(axis_x), p.dot(axis_y), p.dot(axis_z)))
        original_positions = [list(canonical(points[index])) for index in sorted(keep)]
        for vertex in bm.verts:
            game = canonical(body.matrix_world @ vertex.co)
            vertex.co = (game.x, -game.z, game.y)
        bm.normal_update()
        bm.to_mesh(mesh)
        bm.free()
        joints = [list(canonical(rig.matrix_world @ rig.pose.bones[side + name].head))
                  for name in ['Arm', 'ForeArm', 'Hand']]
        export(mesh, 'arm-' + side.lower(), {'joints': joints, 'source': 'characterMedium.fbx',
            'referencePose': 'Original idle.fbx, frame 1; fingers and wrist unmodified',
            'originalPositions': original_positions,
            'sourceVertexIds': sorted(keep),
            'sourceWorldPositions': [list(points[index]) for index in sorted(keep)],
            'basis': [list(axis_x), list(axis_y), list(axis_z)], 'sourceWrist': list(wrist),
            'sourceGround': bottom, 'scale': scale,
            'weights': 'TEXCOORD_1.xy: upper arm, forearm; remainder: hand'})

    mesh = reference.copy()
    for vertex in mesh.vertices:
        p = body.matrix_world @ vertex.co
        vertex.co = (p.x * scale, p.y * scale, (p.z - bottom) * scale)
    # Ground the relaxed pose exactly, independent of animation root offsets.
    floor = min(v.co.z for v in mesh.vertices)
    pose_scale = 1.8 / (max(v.co.z for v in mesh.vertices) - floor)
    for vertex in mesh.vertices:
        vertex.co.z -= floor
        vertex.co *= pose_scale
    export(mesh, 'survivor-male-b')

manifest = {
    'author': 'Kenney', 'pack': 'Animated Characters Survivors', 'version': '1.1',
    'source': 'https://kenney.nl/assets/animated-characters-survivors',
    'download': 'https://kenney.nl/media/pages/assets/animated-characters-survivors/27b16052a7-1774772958/kenney_animated-characters-survivors.zip',
    'archiveSHA256': hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(),
    'license': 'CC0-1.0', 'skin': 'survivorMaleB',
    'runtime': ['survivor-male-b.glb', 'arm-right.glb', 'arm-left.glb', 'License.txt'],
    'bodyHeightMetres': 1.8,
    'animation': 'Unmodified source idle hand pose; original FBX arm geometry; fixed-length elbow IK; hand follows forearm without independent wrist bending.'
}
(OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
print(json.dumps(manifest, indent=2))
